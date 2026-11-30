// Newsletter sending: the email itself, starting (lock + deliveries), batches
// (claim, retry, skip, finish), the routes, test email, copy and one-click
// unsubscribe. Deliveries live in a small in-memory table, so the batch logic
// runs for real against it.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Delivery {
  id: number;
  newsletterId: number;
  subscriberId: number | null;
  status: string;
  attempts: number;
  claimedAt: Date | null;
  sentAt: Date | null;
}
interface Sub {
  id: number;
  email: string;
  token: string;
  confirmedAt: Date | null;
}

const store = vi.hoisted(() => ({
  deliveries: [] as Delivery[],
  subscribers: [] as Sub[],
  nextId: 1,
}));

// Just enough of Prisma's where clauses for the code under test.
type Where = Record<string, unknown>;
function matches(row: Record<string, unknown>, where: Where): boolean {
  return Object.entries(where).every(([key, condition]) => {
    const value = row[key];
    if (
      condition &&
      typeof condition === 'object' &&
      !(condition instanceof Date)
    ) {
      const c = condition as { lt?: Date; gte?: number };
      if (c.lt !== undefined) return value instanceof Date && value < c.lt;
      if (c.gte !== undefined) return (value as number) >= c.gte;
    }
    return value === condition;
  });
}
function apply(row: Delivery, data: Record<string, unknown>) {
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof value === 'object' && 'increment' in value) {
      (row as unknown as Record<string, number>)[key] += (
        value as { increment: number }
      ).increment;
    } else {
      (row as unknown as Record<string, unknown>)[key] = value;
    }
  }
}

const db = vi.hoisted(() => ({
  newsletter: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    create: vi.fn(),
  },
  subscriber: { findMany: vi.fn(), deleteMany: vi.fn() },
  user: { findUnique: vi.fn() },
  siteSettings: { findUnique: vi.fn() },
  newsletterDelivery: {
    groupBy: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    createMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));
vi.mock('@/lib/prisma', () => ({ prisma: db }));

const smtp = vi.hoisted(() => ({
  sendMail: vi.fn(),
  close: vi.fn(),
  createTransport: vi.fn(),
}));
vi.mock('nodemailer', () => ({
  default: { createTransport: smtp.createTransport },
}));

import { absoluteUrls, htmlToText, newsletterMail } from '@/lib/newsletter';
import { BATCH_SIZE, sendBatch, startSending } from '@/lib/newsletter-sending';
import { POST as start } from '@/app/api/newsletters/[id]/send/route';
import { POST as batch } from '@/app/api/newsletters/[id]/send/batch/route';
import { POST as testSend } from '@/app/api/newsletters/[id]/test/route';
import { POST as copy } from '@/app/api/newsletters/[id]/copy/route';
import { POST as oneClick } from '@/app/api/newsletter/unsubscribe/[token]/route';
import { asUser, jsonRequest, params } from './helpers/requests';

const asSuper = asUser('SUPER_ADMIN', 1);
const asOrgAdmin = asUser('ADMIN', 2);
const SMTP_ENV = {
  EMAIL_HOST: 'smtp.example.com',
  EMAIL_FROM: 'grow <noreply@example.com>',
};
const req = () => new Request('http://localhost:3000/api/x');

const subscriber = (id: number, confirmed = true): Sub => ({
  id,
  email: `person${id}@example.com`,
  token: `${'t'.repeat(30)}${String(id).padStart(2, '0')}`,
  confirmedAt: confirmed ? new Date() : null,
});

function seedDeliveries(
  newsletterId: number,
  subscriberIds: (number | null)[]
) {
  for (const subscriberId of subscriberIds) {
    store.deliveries.push({
      id: store.nextId++,
      newsletterId,
      subscriberId,
      status: 'pending',
      attempts: 0,
      claimedAt: null,
      sentAt: null,
    });
  }
}

const NEWSLETTER = {
  subject: 'Herbst',
  html: '<p>Hallo <a href="/organizations">Organisationen</a></p><img src="/uploads/a.png" />',
  sendStartedAt: new Date(),
  sentAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (const [key, value] of Object.entries(SMTP_ENV)) vi.stubEnv(key, value);
  vi.stubEnv('APP_URL', 'https://grow.example');

  store.deliveries = [];
  store.subscribers = [];
  store.nextId = 1;

  smtp.createTransport.mockReturnValue({
    sendMail: smtp.sendMail,
    close: smtp.close,
  });
  smtp.sendMail.mockResolvedValue({});
  db.siteSettings.findUnique.mockResolvedValue({ newsletterEnabled: true });
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) =>
    fn(db)
  );
  db.newsletter.findUnique.mockResolvedValue(NEWSLETTER);
  db.newsletter.updateMany.mockResolvedValue({ count: 1 });

  db.newsletterDelivery.groupBy.mockImplementation(
    async ({ where }: { where: Where }) => {
      const counts = new Map<string, number>();
      for (const row of store.deliveries.filter((d) =>
        matches(d as unknown as Record<string, unknown>, where)
      )) {
        counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
      }
      return [...counts].map(([status, n]) => ({
        status,
        _count: { _all: n },
      }));
    }
  );
  db.newsletterDelivery.updateMany.mockImplementation(
    async ({
      where,
      data,
    }: {
      where: Where;
      data: Record<string, unknown>;
    }) => {
      const rows = store.deliveries.filter((d) =>
        matches(d as unknown as Record<string, unknown>, where)
      );
      rows.forEach((row) => apply(row, data));
      return { count: rows.length };
    }
  );
  db.newsletterDelivery.findMany.mockImplementation(
    async ({ where, take }: { where: Where; take: number }) =>
      store.deliveries
        .filter((d) => matches(d as unknown as Record<string, unknown>, where))
        .slice(0, take)
        .map((d) => ({
          id: d.id,
          attempts: d.attempts,
          subscriber:
            store.subscribers.find((s) => s.id === d.subscriberId) ?? null,
        }))
  );
  db.newsletterDelivery.update.mockImplementation(
    async ({
      where,
      data,
    }: {
      where: { id: number };
      data: Record<string, unknown>;
    }) => {
      const row = store.deliveries.find((d) => d.id === where.id)!;
      apply(row, data);
      return row;
    }
  );
  db.newsletterDelivery.createMany.mockImplementation(
    async ({
      data,
    }: {
      data: { newsletterId: number; subscriberId: number }[];
    }) => {
      seedDeliveries(
        data[0].newsletterId,
        data.map((d) => d.subscriberId)
      );
      return { count: data.length };
    }
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('the newsletter email', () => {
  const mail = () =>
    newsletterMail({
      to: 'maria@example.com',
      subject: 'Herbst',
      html: NEWSLETTER.html,
      base: 'https://grow.example',
      unsubscribeLink: 'https://grow.example/newsletter/unsubscribe/abc',
      oneClickLink: 'https://grow.example/api/newsletter/unsubscribe/abc',
    });

  it('turns links and images on this site into full addresses', () => {
    const { html } = mail();
    expect(html).toContain('href="https://grow.example/organizations"');
    expect(html).toContain('src="https://grow.example/uploads/a.png"');
  });

  it('leaves other sites and protocol-relative links alone', () => {
    expect(
      absoluteUrls(
        '<a href="https://other.example/x">a</a><img src="//cdn.example/b.png">',
        'https://grow.example'
      )
    ).toBe(
      '<a href="https://other.example/x">a</a><img src="//cdn.example/b.png">'
    );
  });

  it('has an unsubscribe link and the Impressum in the footer', () => {
    const { html, text } = mail();
    expect(html).toContain('https://grow.example/newsletter/unsubscribe/abc');
    expect(html).toContain('https://grow.example/impressum');
    expect(text).toContain(
      'Abmelden: https://grow.example/newsletter/unsubscribe/abc'
    );
  });

  it('offers one-click unsubscribe in the headers (RFC 8058)', () => {
    expect(mail().headers).toEqual({
      'List-Unsubscribe':
        '<https://grow.example/api/newsletter/unsubscribe/abc>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });
  });

  it('has a readable plain-text version', () => {
    expect(
      htmlToText(
        '<h2>Titel</h2><p>Erste &amp; zweite</p><ul><li>eins</li><li>zwei</li></ul>'
      )
    ).toBe('Titel\nErste & zweite\n- eins\n- zwei');
  });
});

describe('startSending', () => {
  it('locks the newsletter and creates one delivery per confirmed subscriber', async () => {
    db.newsletter.findUnique.mockResolvedValue({ sendStartedAt: null });
    db.subscriber.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }]);

    const result = await startSending(7);

    expect(result).toMatchObject({
      status: 'started',
      progress: { total: 3, remaining: 3, done: false },
    });
    expect(db.subscriber.findMany.mock.calls[0][0].where).toEqual({
      confirmedAt: { not: null },
    });
    const lock = db.newsletter.updateMany.mock.calls[0][0];
    expect(lock.where).toEqual({ id: 7, sendStartedAt: null });
    expect(lock.data.recipientCount).toBe(3);
    expect(store.deliveries.map((d) => d.subscriberId)).toEqual([1, 2, 3]);
  });

  it('does nothing the second time; returns the progress', async () => {
    db.newsletter.findUnique.mockResolvedValue({ sendStartedAt: new Date() });
    seedDeliveries(7, [1, 2]);

    const result = await startSending(7);

    expect(result).toMatchObject({ status: 'already_started' });
    expect(db.newsletterDelivery.createMany).not.toHaveBeenCalled();
  });

  it('loses the race to a simultaneous start without creating deliveries', async () => {
    db.newsletter.findUnique.mockResolvedValue({ sendStartedAt: null });
    db.subscriber.findMany.mockResolvedValue([{ id: 1 }]);
    db.newsletter.updateMany.mockResolvedValue({ count: 0 });

    const result = await startSending(7);

    expect(result.status).toBe('already_started');
    expect(db.newsletterDelivery.createMany).not.toHaveBeenCalled();
  });

  it('refuses to start without confirmed subscribers, and does not lock', async () => {
    db.newsletter.findUnique.mockResolvedValue({ sendStartedAt: null });
    db.subscriber.findMany.mockResolvedValue([]);

    expect((await startSending(7)).status).toBe('no_subscribers');
    expect(db.newsletter.updateMany).not.toHaveBeenCalled();
  });
});

describe('sendBatch', () => {
  it(`sends at most ${BATCH_SIZE} emails per batch, in one SMTP connection`, async () => {
    store.subscribers = Array.from({ length: 25 }, (_, i) => subscriber(i + 1));
    seedDeliveries(
      7,
      store.subscribers.map((s) => s.id)
    );

    const first = await sendBatch(req(), 7);

    expect(first).toMatchObject({
      status: 'ok',
      progress: { total: 25, sent: BATCH_SIZE, remaining: 25 - BATCH_SIZE },
    });
    expect(smtp.sendMail).toHaveBeenCalledTimes(BATCH_SIZE);
    expect(smtp.createTransport).toHaveBeenCalledTimes(1);
    expect(smtp.close).toHaveBeenCalledTimes(1);
  });

  it('sends each subscriber their own unsubscribe links', async () => {
    store.subscribers = [subscriber(1)];
    seedDeliveries(7, [1]);

    await sendBatch(req(), 7);

    const mail = smtp.sendMail.mock.calls[0][0];
    expect(mail.to).toBe('person1@example.com');
    expect(mail.subject).toBe('Herbst');
    const token = store.subscribers[0].token;
    expect(mail.html).toContain(`/newsletter/unsubscribe/${token}`);
    expect(mail.headers['List-Unsubscribe']).toBe(
      `<https://grow.example/api/newsletter/unsubscribe/${token}>`
    );
  });

  it('finishes: marks the newsletter as sent when nothing is left', async () => {
    store.subscribers = [subscriber(1), subscriber(2)];
    seedDeliveries(7, [1, 2]);

    const result = await sendBatch(req(), 7);

    expect(result).toMatchObject({
      progress: { sent: 2, remaining: 0, done: true },
    });
    const finish = db.newsletter.updateMany.mock.calls.at(-1)![0];
    expect(finish.where).toEqual({ id: 7, sentAt: null });
    expect(finish.data.sentAt).toBeInstanceOf(Date);
  });

  it('skips people who unsubscribed or were deleted since sending started', async () => {
    store.subscribers = [subscriber(1)];
    // 2: deleted (subscriberId set to null), 3: no longer confirmed
    store.subscribers.push(subscriber(3, false));
    seedDeliveries(7, [1, null, 3]);

    const result = await sendBatch(req(), 7);

    expect(smtp.sendMail).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      progress: { sent: 1, skipped: 2, done: true },
    });
  });

  it('tries a failed email again, and gives up after 3 attempts', async () => {
    store.subscribers = [subscriber(1)];
    seedDeliveries(7, [1]);
    smtp.sendMail.mockRejectedValue(
      Object.assign(new Error('535 auth'), { code: 'EAUTH' })
    );

    const one = await sendBatch(req(), 7);
    expect(one).toMatchObject({ progress: { remaining: 1, failed: 0 } });
    await sendBatch(req(), 7);
    const three = await sendBatch(req(), 7);

    expect(three).toMatchObject({
      progress: { failed: 1, remaining: 0, done: true },
    });
    expect(smtp.sendMail).toHaveBeenCalledTimes(3);
    // Failures are logged without the address.
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain('person1@example.com');
  });

  it('never sends an email that another batch has claimed', async () => {
    store.subscribers = [subscriber(1), subscriber(2)];
    seedDeliveries(7, [1, 2]);
    // A second tab claimed the first one a moment ago.
    Object.assign(store.deliveries[0], {
      status: 'sending',
      claimedAt: new Date(),
      attempts: 1,
    });

    const result = await sendBatch(req(), 7);

    expect(smtp.sendMail).toHaveBeenCalledTimes(1);
    expect(smtp.sendMail.mock.calls[0][0].to).toBe('person2@example.com');
    expect(result).toMatchObject({ progress: { sent: 1, remaining: 1 } });
  });

  it('takes over an email whose batch never finished (closed tab)', async () => {
    store.subscribers = [subscriber(1)];
    seedDeliveries(7, [1]);
    Object.assign(store.deliveries[0], {
      status: 'sending',
      claimedAt: new Date(Date.now() - 20 * 60_000),
      attempts: 1,
    });

    const result = await sendBatch(req(), 7);

    expect(smtp.sendMail).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ progress: { sent: 1, done: true } });
  });

  it('does not start a send by itself', async () => {
    db.newsletter.findUnique.mockResolvedValue({
      ...NEWSLETTER,
      sendStartedAt: null,
    });
    expect((await sendBatch(req(), 7)).status).toBe('not_started');
  });

  it('needs SMTP', async () => {
    vi.stubEnv('EMAIL_HOST', '');
    expect((await sendBatch(req(), 7)).status).toBe('no_smtp');
  });
});

describe('send routes', () => {
  const post = (handler: typeof start, path: string, headers = asSuper) =>
    handler(jsonRequest(path, 'POST', {}, headers), params(7));

  it.each([
    ['start', start, '/api/newsletters/7/send'],
    ['batch', batch, '/api/newsletters/7/send/batch'],
    ['test', testSend, '/api/newsletters/7/test'],
    ['copy', copy, '/api/newsletters/7/copy'],
  ])('%s is for super admins only', async (_name, handler, path) => {
    const res = await post(handler as typeof start, path, asOrgAdmin);
    expect(res.status).toBe(403);
  });

  it('refuses to send while the newsletter is switched off', async () => {
    db.siteSettings.findUnique.mockResolvedValue({ newsletterEnabled: false });
    for (const [handler, path] of [
      [start, '/api/newsletters/7/send'],
      [batch, '/api/newsletters/7/send/batch'],
    ] as const) {
      const res = await post(handler, path);
      expect(res.status).toBe(409);
      expect((await res.json()).error).toBe('newsletter_off');
    }
    expect(db.newsletterDelivery.createMany).not.toHaveBeenCalled();
    expect(smtp.sendMail).not.toHaveBeenCalled();
  });

  it('refuses to start without SMTP, before locking anything', async () => {
    vi.stubEnv('EMAIL_HOST', '');
    const res = await post(start, '/api/newsletters/7/send');
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('no_smtp');
    expect(db.newsletter.updateMany).not.toHaveBeenCalled();
  });

  it('answers with the code no_subscribers', async () => {
    db.newsletter.findUnique.mockResolvedValue({ sendStartedAt: null });
    db.subscriber.findMany.mockResolvedValue([]);
    const res = await post(start, '/api/newsletters/7/send');
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('no_subscribers');
  });

  it('starts and returns the progress', async () => {
    db.newsletter.findUnique.mockResolvedValue({ sendStartedAt: null });
    db.subscriber.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    const res = await post(start, '/api/newsletters/7/send');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ total: 2, remaining: 2 });
  });

  it('sends a batch and returns the progress', async () => {
    store.subscribers = [subscriber(1)];
    seedDeliveries(7, [1]);
    const res = await post(batch, '/api/newsletters/7/send/batch');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ sent: 1, done: true });
  });

  it('answers 404 for an invalid id', async () => {
    const res = await start(
      jsonRequest('/api/newsletters/abc/send', 'POST', {}, asSuper),
      params('abc')
    );
    expect(res.status).toBe(404);
  });
});

describe('test email', () => {
  it('goes only to the logged-in super admin, marked as a test', async () => {
    db.user.findUnique.mockResolvedValue({ email: 'grow@example.com' });

    const res = await testSend(
      jsonRequest('/api/newsletters/7/test', 'POST', {}, asSuper),
      params(7)
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ to: 'grow@example.com' });
    expect(smtp.sendMail).toHaveBeenCalledTimes(1);
    const mail = smtp.sendMail.mock.calls[0][0];
    expect(mail.to).toBe('grow@example.com');
    expect(mail.subject).toBe('[Test] Herbst');
    expect(db.user.findUnique.mock.calls[0][0].where).toEqual({ id: 1 });
    // Nothing is locked or queued.
    expect(db.newsletter.updateMany).not.toHaveBeenCalled();
    expect(db.subscriber.findMany).not.toHaveBeenCalled();
  });

  it('works while the newsletter is switched off', async () => {
    db.siteSettings.findUnique.mockResolvedValue({ newsletterEnabled: false });
    db.user.findUnique.mockResolvedValue({ email: 'grow@example.com' });
    const res = await testSend(
      jsonRequest('/api/newsletters/7/test', 'POST', {}, asSuper),
      params(7)
    );
    expect(res.status).toBe(200);
  });

  it('reports when the mail server refuses it', async () => {
    db.user.findUnique.mockResolvedValue({ email: 'grow@example.com' });
    smtp.sendMail.mockRejectedValue(new Error('535'));
    const res = await testSend(
      jsonRequest('/api/newsletters/7/test', 'POST', {}, asSuper),
      params(7)
    );
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('send_failed');
  });
});

describe('copy', () => {
  it('creates a new draft with the same content', async () => {
    db.newsletter.findUnique.mockResolvedValue({
      subject: 'Herbst',
      content: [{ type: 'paragraph' }],
      html: '<p>Hallo</p>',
    });
    db.newsletter.create.mockResolvedValue({
      id: 9,
      subject: 'Herbst (Kopie)',
    });

    const res = await copy(
      jsonRequest('/api/newsletters/7/copy', 'POST', {}, asSuper),
      params(7)
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: 9, subject: 'Herbst (Kopie)' });
    const { data } = db.newsletter.create.mock.calls[0][0];
    expect(data).toEqual({
      subject: 'Herbst (Kopie)',
      content: [{ type: 'paragraph' }],
      html: '<p>Hallo</p>',
      createdById: 1,
    });
    expect(data).not.toHaveProperty('sendStartedAt');
  });

  it('keeps the subject within 255 characters', async () => {
    db.newsletter.findUnique.mockResolvedValue({
      subject: 'x'.repeat(255),
      content: [],
      html: '<p>x</p>',
    });
    db.newsletter.create.mockResolvedValue({ id: 9, subject: '' });
    await copy(
      jsonRequest('/api/newsletters/7/copy', 'POST', {}, asSuper),
      params(7)
    );
    expect(db.newsletter.create.mock.calls[0][0].data.subject).toHaveLength(
      255
    );
  });
});

describe('one-click unsubscribe (List-Unsubscribe-Post)', () => {
  const TOKEN = 'T'.repeat(32);
  const click = (token: string) =>
    oneClick(
      new Request(`http://localhost:3000/api/newsletter/unsubscribe/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'List-Unsubscribe=One-Click',
      }),
      { params: Promise.resolve({ token }) }
    );

  it('deletes the subscriber without a page', async () => {
    db.subscriber.deleteMany.mockResolvedValue({ count: 1 });
    expect((await click(TOKEN)).status).toBe(200);
    expect(db.subscriber.deleteMany).toHaveBeenCalledWith({
      where: { token: TOKEN },
    });
  });

  it('works while the newsletter is switched off', async () => {
    db.siteSettings.findUnique.mockResolvedValue({ newsletterEnabled: false });
    db.subscriber.deleteMany.mockResolvedValue({ count: 1 });
    expect((await click(TOKEN)).status).toBe(200);
  });

  it('answers the same for an unknown token', async () => {
    db.subscriber.deleteMany.mockResolvedValue({ count: 0 });
    expect((await click(TOKEN)).status).toBe(200);
  });

  it('does not look up a malformed token', async () => {
    expect((await click('nope')).status).toBe(400);
    expect(db.subscriber.deleteMany).not.toHaveBeenCalled();
  });
});
