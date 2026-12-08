// Newsletter: sign-up with double opt-in, confirm, unsubscribe, the
// dashboard routes for newsletters and subscribers, HTML sanitising.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  subscriber: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
  },
  siteSettings: { findUnique: vi.fn(), upsert: vi.fn() },
  newsletter: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  newsletterDelivery: { groupBy: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ prisma: db }));

const limits = vi.hoisted(() => ({ hitLimit: vi.fn() }));
vi.mock('@/lib/rate-limit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rate-limit')>()),
  hitLimit: limits.hitLimit,
}));

const smtp = vi.hoisted(() => ({
  sendMail: vi.fn(),
  createTransport: vi.fn(),
}));
vi.mock('nodemailer', () => ({
  default: { createTransport: smtp.createTransport },
}));

import {
  confirmationMail,
  confirmationRecentlySent,
  confirmationValidSince,
  newSubscriberToken,
  sanitizeNewsletterHtml,
} from '@/lib/newsletter';
import { NewsletterSchema, SubscribeSchema } from '@/lib/schemas/newsletter';
import { POST as subscribe } from '@/app/api/newsletter/subscribe/route';
import { POST as confirm } from '@/app/api/newsletter/confirm/route';
import { POST as unsubscribe } from '@/app/api/newsletter/unsubscribe/route';
import { GET as status } from '@/app/api/newsletter/status/route';
import { PUT as updateSettings } from '@/app/api/newsletters/settings/route';
import {
  GET as listNewsletters,
  POST as create,
} from '@/app/api/newsletters/route';
import {
  DELETE as removeNewsletter,
  GET as getNewsletter,
  PUT as update,
} from '@/app/api/newsletters/[id]/route';
import { GET as listSubscribers } from '@/app/api/subscribers/route';
import { DELETE as removeSubscriber } from '@/app/api/subscribers/[id]/route';
import { asUser, jsonRequest, params } from './helpers/requests';

const TOKEN = 'T'.repeat(32);
const SMTP_ENV = {
  EMAIL_HOST: 'smtp.example.com',
  EMAIL_FROM: 'grow <noreply@example.com>',
};
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * MINUTE);

const validNewsletter = {
  subject: '  Herbst-Newsletter  ',
  content: [{ type: 'paragraph', content: 'Hallo' }],
  html: '<p>Hallo</p>',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  smtp.createTransport.mockReturnValue({ sendMail: smtp.sendMail });
  smtp.sendMail.mockResolvedValue({});
  db.subscriber.deleteMany.mockResolvedValue({ count: 0 });
  // Switched on unless a test switches it off.
  db.siteSettings.findUnique.mockResolvedValue({ newsletterEnabled: true });
  limits.hitLimit.mockResolvedValue(null);
  for (const [key, value] of Object.entries(SMTP_ENV)) {
    vi.stubEnv(key, value);
  }
  vi.stubEnv('APP_URL', 'https://grow.example');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('helpers', () => {
  it('makes 32-character random tokens', () => {
    const tokens = new Set(Array.from({ length: 50 }, newSubscriberToken));
    expect(tokens.size).toBe(50);
    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it('allows one confirmation email per address every 10 minutes', () => {
    expect(confirmationRecentlySent(minutesAgo(5))).toBe(true);
    expect(confirmationRecentlySent(minutesAgo(11))).toBe(false);
  });

  it('keeps confirmation links valid for 7 days', () => {
    const now = new Date('2026-11-29T12:00:00Z');
    expect(confirmationValidSince(now).toISOString()).toBe(
      '2026-11-22T12:00:00.000Z'
    );
  });

  it('writes the confirmation email in German or English', () => {
    const link = 'https://grow.example/newsletter/confirm/abc?x=<b>';
    const de = confirmationMail({ to: 'a@example.com', language: 'de', link });
    const en = confirmationMail({ to: 'a@example.com', language: 'en', link });
    expect(de.subject).toContain('bestätigen');
    expect(en.subject).toContain('confirm');
    expect(de.text).toContain(link);
    // The link is escaped in the HTML part.
    expect(de.html).toContain('x=&lt;b&gt;');
    expect(de.html).not.toContain('<b>');
  });
});

describe('sanitizeNewsletterHtml', () => {
  it('keeps the formatting the editor produces', () => {
    const html =
      '<h2>Titel</h2><p><strong>fett</strong> <em>kursiv</em> <u>unter</u></p>' +
      '<ul><li>eins</li></ul><img src="https://blob.example/a.png" alt="Bild">';
    // Same markup; void tags are written self-closing.
    expect(sanitizeNewsletterHtml(html)).toBe(html.replace(/">$/, '" />'));
  });

  it('removes scripts, event handlers and dangerous URLs', () => {
    const html =
      '<p onclick="alert(1)">Hi</p><script>alert(1)</script>' +
      '<a href="javascript:alert(1)">x</a><img src="data:image/png;base64,AAA">' +
      '<iframe src="https://evil.example"></iframe>';
    const clean = sanitizeNewsletterHtml(html);
    expect(clean).not.toMatch(/onclick|script|javascript:|data:|iframe/);
    expect(clean).toContain('<p>Hi</p>');
  });

  it('opens links in a new tab without a referrer', () => {
    expect(sanitizeNewsletterHtml('<a href="https://grow.example">g</a>')).toBe(
      '<a href="https://grow.example" target="_blank" rel="noopener noreferrer">g</a>'
    );
  });

  it('keeps colours and alignment, drops other styles', () => {
    const clean = sanitizeNewsletterHtml(
      '<p style="color:#ff0000;text-align:center;position:fixed">x</p>'
    );
    expect(clean).toContain('color:#ff0000');
    expect(clean).toContain('text-align:center');
    expect(clean).not.toContain('position');
  });
});

describe('schemas', () => {
  it('normalises the email and defaults the language to German', () => {
    const parsed = SubscribeSchema.parse({
      email: '  Maria@Example.COM ',
      language: 'fr',
    });
    expect(parsed).toEqual({ email: 'maria@example.com', language: 'de' });
  });

  it('refuses an invalid email', () => {
    expect(SubscribeSchema.safeParse({ email: 'nope' }).success).toBe(false);
  });

  it('needs a subject and content for a newsletter', () => {
    expect(NewsletterSchema.safeParse(validNewsletter).success).toBe(true);
    expect(
      NewsletterSchema.safeParse({ ...validNewsletter, subject: '  ' }).success
    ).toBe(false);
    expect(
      NewsletterSchema.safeParse({ ...validNewsletter, html: '  ' }).success
    ).toBe(false);
    expect(
      NewsletterSchema.safeParse({
        ...validNewsletter,
        subject: 'x'.repeat(256),
      }).success
    ).toBe(false);
  });
});

describe('POST /api/newsletter/subscribe', () => {
  const signUp = (body: unknown) =>
    subscribe(jsonRequest('/api/newsletter/subscribe', 'POST', body));

  it('stores a new address unconfirmed and emails a confirmation link', async () => {
    db.subscriber.findUnique.mockResolvedValue(null);
    db.subscriber.create.mockResolvedValue({ id: 5 });

    const res = await signUp({ email: 'Maria@Example.com', language: 'en' });

    expect(res.status).toBe(200);
    const data = db.subscriber.create.mock.calls[0][0].data;
    expect(data.email).toBe('maria@example.com');
    expect(data.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(data).not.toHaveProperty('confirmedAt');
    const mail = smtp.sendMail.mock.calls[0][0];
    expect(mail.to).toBe('maria@example.com');
    expect(mail.subject).toContain('confirm');
    expect(mail.text).toContain(
      `https://grow.example/newsletter/confirm/${data.token}`
    );
  });

  it('deletes unconfirmed sign-ups whose link has expired', async () => {
    db.subscriber.findUnique.mockResolvedValue(null);
    db.subscriber.create.mockResolvedValue({ id: 5 });

    await signUp({ email: 'maria@example.com' });

    const where = db.subscriber.deleteMany.mock.calls[0][0].where;
    expect(where.confirmedAt).toBeNull();
    const cutoff = where.confirmationSentAt.lt.getTime();
    expect(Math.abs(Date.now() - 7 * DAY - cutoff)).toBeLessThan(5000);
  });

  it('gives the same answer for an address that is already subscribed, and sends nothing', async () => {
    db.subscriber.findUnique.mockResolvedValue(null);
    db.subscriber.create.mockResolvedValue({ id: 5 });
    const fresh = await (await signUp({ email: 'new@example.com' })).json();

    vi.clearAllMocks();
    db.subscriber.deleteMany.mockResolvedValue({ count: 0 });
    db.subscriber.findUnique.mockResolvedValue({
      id: 6,
      confirmedAt: new Date(),
      confirmationSentAt: minutesAgo(60 * 24),
    });
    const res = await signUp({ email: 'old@example.com' });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(fresh);
    expect(smtp.sendMail).not.toHaveBeenCalled();
    expect(db.subscriber.update).not.toHaveBeenCalled();
  });

  it('does not email an unconfirmed address again within 10 minutes', async () => {
    db.subscriber.findUnique.mockResolvedValue({
      id: 6,
      confirmedAt: null,
      confirmationSentAt: minutesAgo(3),
    });

    const res = await signUp({ email: 'maria@example.com' });

    expect(res.status).toBe(200);
    expect(smtp.sendMail).not.toHaveBeenCalled();
    expect(db.subscriber.update).not.toHaveBeenCalled();
  });

  it('sends a new link after 10 minutes; the old one stops working', async () => {
    db.subscriber.findUnique.mockResolvedValue({
      id: 6,
      confirmedAt: null,
      confirmationSentAt: minutesAgo(30),
    });
    db.subscriber.update.mockResolvedValue({ id: 6 });

    await signUp({ email: 'maria@example.com' });

    const { where, data } = db.subscriber.update.mock.calls[0][0];
    expect(where).toEqual({ id: 6 });
    expect(data.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(smtp.sendMail).toHaveBeenCalledTimes(1);
  });

  it('ignores bots that fill in the hidden field', async () => {
    const res = await signUp({
      email: 'bot@example.com',
      website: 'https://spam.example',
    });

    expect(res.status).toBe(200);
    expect(db.subscriber.findUnique).not.toHaveBeenCalled();
    expect(db.subscriber.create).not.toHaveBeenCalled();
    expect(smtp.sendMail).not.toHaveBeenCalled();
  });

  it('still answers when no mail server is set up', async () => {
    vi.stubEnv('EMAIL_HOST', '');
    db.subscriber.findUnique.mockResolvedValue(null);
    db.subscriber.create.mockResolvedValue({ id: 5 });

    const res = await signUp({ email: 'maria@example.com' });

    expect(res.status).toBe(200);
    expect(smtp.sendMail).not.toHaveBeenCalled();
  });

  it('treats two sign-ups at the same moment as one', async () => {
    db.subscriber.findUnique.mockResolvedValue(null);
    db.subscriber.create.mockRejectedValue(
      Object.assign(new Error('Unique constraint'), {
        name: 'PrismaClientKnownRequestError',
        code: 'P2002',
      })
    );

    expect((await signUp({ email: 'maria@example.com' })).status).toBe(200);
  });

  it('refuses an invalid email', async () => {
    expect((await signUp({ email: 'not-an-email' })).status).toBe(400);
    expect((await signUp(undefined)).status).toBe(400);
  });

  it('never logs the email address or the token', async () => {
    db.subscriber.findUnique.mockResolvedValue(null);
    db.subscriber.create.mockResolvedValue({ id: 5 });

    await signUp({ email: 'maria@example.com' });

    const token = db.subscriber.create.mock.calls[0][0].data.token;
    const logged = JSON.stringify(vi.mocked(console.info).mock.calls);
    expect(logged).not.toContain('maria@example.com');
    expect(logged).not.toContain(token);
  });
});

describe('POST /api/newsletter/confirm', () => {
  const confirmToken = (token: unknown) =>
    confirm(jsonRequest('/api/newsletter/confirm', 'POST', { token }));

  it('confirms a pending subscription', async () => {
    db.subscriber.findUnique.mockResolvedValue({
      id: 6,
      confirmedAt: null,
      confirmationSentAt: minutesAgo(60),
    });
    db.subscriber.update.mockResolvedValue({});

    const res = await confirmToken(TOKEN);

    expect(res.status).toBe(200);
    expect(db.subscriber.findUnique.mock.calls[0][0].where).toEqual({
      token: TOKEN,
    });
    const { where, data } = db.subscriber.update.mock.calls[0][0];
    expect(where).toEqual({ id: 6 });
    expect(data.confirmedAt).toBeInstanceOf(Date);
  });

  it('answers OK again for an address that is already confirmed', async () => {
    db.subscriber.findUnique.mockResolvedValue({
      id: 6,
      confirmedAt: minutesAgo(5),
      confirmationSentAt: minutesAgo(60),
    });

    expect((await confirmToken(TOKEN)).status).toBe(200);
    expect(db.subscriber.update).not.toHaveBeenCalled();
  });

  it('refuses a link older than 7 days', async () => {
    db.subscriber.findUnique.mockResolvedValue({
      id: 6,
      confirmedAt: null,
      confirmationSentAt: new Date(Date.now() - 8 * DAY),
    });

    expect((await confirmToken(TOKEN)).status).toBe(404);
    expect(db.subscriber.update).not.toHaveBeenCalled();
  });

  it('refuses an unknown token', async () => {
    db.subscriber.findUnique.mockResolvedValue(null);
    expect((await confirmToken(TOKEN)).status).toBe(404);
  });

  it('does not look up malformed tokens', async () => {
    for (const token of ['short', `${TOKEN}x`, 'T'.repeat(31) + '/', 42]) {
      expect((await confirmToken(token)).status).toBe(400);
    }
    expect(db.subscriber.findUnique).not.toHaveBeenCalled();
  });
});

describe('POST /api/newsletter/unsubscribe', () => {
  const unsubscribeToken = (token: unknown) =>
    unsubscribe(jsonRequest('/api/newsletter/unsubscribe', 'POST', { token }));

  it('deletes the subscriber', async () => {
    db.subscriber.deleteMany.mockResolvedValue({ count: 1 });

    const res = await unsubscribeToken(TOKEN);

    expect(res.status).toBe(200);
    expect(db.subscriber.deleteMany).toHaveBeenCalledWith({
      where: { token: TOKEN },
    });
  });

  it('gives the same answer when the address was already removed', async () => {
    db.subscriber.deleteMany.mockResolvedValue({ count: 0 });
    expect((await unsubscribeToken(TOKEN)).status).toBe(200);
  });

  it('refuses a malformed token', async () => {
    expect((await unsubscribeToken('nope')).status).toBe(400);
    expect(db.subscriber.deleteMany).not.toHaveBeenCalled();
  });
});

describe('dashboard routes are for super admins only', () => {
  const asOrgAdmin = asUser('ADMIN', 2);

  it.each([
    [
      'list newsletters',
      () =>
        listNewsletters(
          jsonRequest('/api/newsletters', 'GET', undefined, asOrgAdmin)
        ),
    ],
    [
      'create a newsletter',
      () =>
        create(
          jsonRequest('/api/newsletters', 'POST', validNewsletter, asOrgAdmin)
        ),
    ],
    [
      'get a newsletter',
      () =>
        getNewsletter(
          jsonRequest('/api/newsletters/1', 'GET', undefined, asOrgAdmin),
          params(1)
        ),
    ],
    [
      'update a newsletter',
      () =>
        update(
          jsonRequest('/api/newsletters/1', 'PUT', validNewsletter, asOrgAdmin),
          params(1)
        ),
    ],
    [
      'delete a newsletter',
      () =>
        removeNewsletter(
          jsonRequest('/api/newsletters/1', 'DELETE', undefined, asOrgAdmin),
          params(1)
        ),
    ],
    [
      'list subscribers',
      () =>
        listSubscribers(
          jsonRequest('/api/subscribers', 'GET', undefined, asOrgAdmin)
        ),
    ],
    [
      'delete a subscriber',
      () =>
        removeSubscriber(
          jsonRequest('/api/subscribers/1', 'DELETE', undefined, asOrgAdmin),
          params(1)
        ),
    ],
  ])('an organisation admin cannot %s', async (_name, call) => {
    expect((await call()).status).toBe(403);
    expect(db.newsletter.findMany).not.toHaveBeenCalled();
    expect(db.subscriber.findMany).not.toHaveBeenCalled();
  });

  it('refuses a request without a user', async () => {
    const res = await listNewsletters(jsonRequest('/api/newsletters', 'GET'));
    expect(res.status).toBe(401);
  });
});

describe('newsletters (super admin)', () => {
  const asSuper = asUser('SUPER_ADMIN', 1);

  it('lists newsletters with search and pagination, without content', async () => {
    db.newsletter.findMany.mockResolvedValue([{ id: 1, subject: 'Herbst' }]);
    db.newsletter.count.mockResolvedValue(11);

    const res = await listNewsletters(
      jsonRequest(
        '/api/newsletters?page=2&search=herbst',
        'GET',
        undefined,
        asSuper
      )
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      totalCount: 11,
      totalPages: 2,
      currentPage: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });
    const query = db.newsletter.findMany.mock.calls[0][0];
    expect(query.where).toEqual({
      subject: { contains: 'herbst', mode: 'insensitive' },
    });
    expect(query.skip).toBe(10);
    expect(query.select).not.toHaveProperty('content');
    expect(query.select).not.toHaveProperty('html');
  });

  it('adds the sent and failed emails of sent newsletters', async () => {
    db.newsletter.findMany.mockResolvedValue([
      { id: 1, subject: 'Entwurf', sendStartedAt: null },
      {
        id: 2,
        subject: 'Herbst',
        sendStartedAt: new Date(),
        recipientCount: 5,
      },
    ]);
    db.newsletter.count.mockResolvedValue(2);
    db.newsletterDelivery.groupBy.mockResolvedValue([
      { newsletterId: 2, status: 'sent', _count: { _all: 3 } },
      { newsletterId: 2, status: 'failed', _count: { _all: 2 } },
    ]);

    const res = await listNewsletters(
      jsonRequest('/api/newsletters', 'GET', undefined, asSuper)
    );
    const { results } = await res.json();

    expect(db.newsletterDelivery.groupBy.mock.calls[0][0].where).toMatchObject({
      newsletterId: { in: [2] },
    });
    expect(results[0]).toMatchObject({ sentCount: 0, failedCount: 0 });
    expect(results[1]).toMatchObject({ sentCount: 3, failedCount: 2 });
  });

  it('creates a newsletter with sanitised HTML', async () => {
    db.newsletter.create.mockResolvedValue({
      id: 3,
      subject: 'Herbst-Newsletter',
    });

    const res = await create(
      jsonRequest(
        '/api/newsletters',
        'POST',
        { ...validNewsletter, html: '<p>Hallo</p><script>alert(1)</script>' },
        asSuper
      )
    );

    expect(res.status).toBe(201);
    const { data } = db.newsletter.create.mock.calls[0][0];
    expect(data).toMatchObject({
      subject: 'Herbst-Newsletter',
      content: validNewsletter.content,
      html: '<p>Hallo</p>',
      createdById: 1,
    });
  });

  it('refuses a newsletter without a subject', async () => {
    const res = await create(
      jsonRequest(
        '/api/newsletters',
        'POST',
        { ...validNewsletter, subject: '' },
        asSuper
      )
    );
    expect(res.status).toBe(400);
    expect(db.newsletter.create).not.toHaveBeenCalled();
  });

  it('returns one newsletter with its blocks for editing', async () => {
    db.newsletter.findUnique.mockResolvedValue({ id: 3, ...validNewsletter });

    const res = await getNewsletter(
      jsonRequest('/api/newsletters/3', 'GET', undefined, asSuper),
      params(3)
    );

    expect(res.status).toBe(200);
    expect((await res.json()).content).toEqual(validNewsletter.content);
  });

  it('answers 404 for a missing or invalid id', async () => {
    db.newsletter.findUnique.mockResolvedValue(null);
    const get = (id: string) =>
      getNewsletter(
        jsonRequest(`/api/newsletters/${id}`, 'GET', undefined, asSuper),
        params(id)
      );
    expect((await get('99')).status).toBe(404);
    expect((await get('abc')).status).toBe(404);
  });

  it('updates a draft and sanitises the HTML again', async () => {
    db.newsletter.updateMany.mockResolvedValue({ count: 1 });
    db.newsletter.findUnique.mockResolvedValue({ id: 3, subject: 'x' });

    const res = await update(
      jsonRequest(
        '/api/newsletters/3',
        'PUT',
        { ...validNewsletter, html: '<p onclick="x()">Neu</p>' },
        asSuper
      ),
      params(3)
    );

    expect(res.status).toBe(200);
    const { where, data } = db.newsletter.updateMany.mock.calls[0][0];
    // Only drafts can be changed.
    expect(where).toEqual({ id: 3, sendStartedAt: null });
    expect(data.html).toBe('<p>Neu</p>');
  });

  it('refuses to change a newsletter that was sent', async () => {
    db.newsletter.updateMany.mockResolvedValue({ count: 0 });
    db.newsletter.count.mockResolvedValue(1);
    const res = await update(
      jsonRequest('/api/newsletters/3', 'PUT', validNewsletter, asSuper),
      params(3)
    );
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('locked');
  });

  it('answers 404 when updating a newsletter that does not exist', async () => {
    db.newsletter.updateMany.mockResolvedValue({ count: 0 });
    db.newsletter.count.mockResolvedValue(0);
    const res = await update(
      jsonRequest('/api/newsletters/99', 'PUT', validNewsletter, asSuper),
      params(99)
    );
    expect(res.status).toBe(404);
  });

  it('deletes a draft or a finished newsletter', async () => {
    db.newsletter.deleteMany.mockResolvedValue({ count: 1 });
    const res = await removeNewsletter(
      jsonRequest('/api/newsletters/3', 'DELETE', undefined, asSuper),
      params(3)
    );
    expect(res.status).toBe(204);
    expect(db.newsletter.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 3,
        OR: [{ sendStartedAt: null }, { sentAt: { not: null } }],
      },
    });
  });

  it('refuses to delete a newsletter that is still being sent', async () => {
    db.newsletter.deleteMany.mockResolvedValue({ count: 0 });
    db.newsletter.count.mockResolvedValue(1);
    const res = await removeNewsletter(
      jsonRequest('/api/newsletters/3', 'DELETE', undefined, asSuper),
      params(3)
    );
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('sending');
  });

  it('answers 404 when deleting a newsletter that does not exist', async () => {
    db.newsletter.deleteMany.mockResolvedValue({ count: 0 });
    db.newsletter.count.mockResolvedValue(0);
    const res = await removeNewsletter(
      jsonRequest('/api/newsletters/3', 'DELETE', undefined, asSuper),
      params(3)
    );
    expect(res.status).toBe(404);
  });
});

describe('subscribers (super admin)', () => {
  const asSuper = asUser('SUPER_ADMIN', 1);

  it('lists subscribers without their tokens, with the confirmed count', async () => {
    db.subscriber.findMany.mockResolvedValue([
      {
        id: 1,
        email: 'a@example.com',
        confirmedAt: null,
        createdAt: new Date(),
      },
    ]);
    db.subscriber.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    const res = await listSubscribers(
      jsonRequest('/api/subscribers?search=a%40', 'GET', undefined, asSuper)
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ totalCount: 1, confirmedCount: 0 });
    const query = db.subscriber.findMany.mock.calls[0][0];
    expect(query.select).not.toHaveProperty('token');
    expect(query.where).toEqual({
      email: { contains: 'a@', mode: 'insensitive' },
    });
  });

  it('deletes a subscriber', async () => {
    db.subscriber.deleteMany.mockResolvedValue({ count: 1 });
    const res = await removeSubscriber(
      jsonRequest('/api/subscribers/4', 'DELETE', undefined, asSuper),
      params(4)
    );
    expect(res.status).toBe(204);
    expect(db.subscriber.deleteMany).toHaveBeenCalledWith({ where: { id: 4 } });
  });

  it('answers 404 for a subscriber that does not exist', async () => {
    db.subscriber.deleteMany.mockResolvedValue({ count: 0 });
    const res = await removeSubscriber(
      jsonRequest('/api/subscribers/4', 'DELETE', undefined, asSuper),
      params(4)
    );
    expect(res.status).toBe(404);
  });
});

describe('switching the newsletter on and off', () => {
  const asSuper = asUser('SUPER_ADMIN', 1);
  const switchOff = () =>
    db.siteSettings.findUnique.mockResolvedValue({ newsletterEnabled: false });

  it('is off when nothing has been saved yet', async () => {
    db.siteSettings.findUnique.mockResolvedValue(null);
    const res = await status();
    expect(await res.json()).toEqual({ enabled: false });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('reports the saved state', async () => {
    expect(await (await status()).json()).toEqual({ enabled: true });
  });

  it('refuses sign-ups while off, without storing or sending anything', async () => {
    switchOff();
    const res = await subscribe(
      jsonRequest('/api/newsletter/subscribe', 'POST', {
        email: 'maria@example.com',
      })
    );
    expect(res.status).toBe(410);
    expect(db.subscriber.create).not.toHaveBeenCalled();
    expect(db.subscriber.deleteMany).not.toHaveBeenCalled();
    expect(smtp.sendMail).not.toHaveBeenCalled();
  });

  it('refuses confirmations while off', async () => {
    switchOff();
    const res = await confirm(
      jsonRequest('/api/newsletter/confirm', 'POST', { token: TOKEN })
    );
    expect(res.status).toBe(410);
    expect(db.subscriber.update).not.toHaveBeenCalled();
  });

  it('still lets people unsubscribe while off', async () => {
    switchOff();
    db.subscriber.deleteMany.mockResolvedValue({ count: 1 });
    const res = await unsubscribe(
      jsonRequest('/api/newsletter/unsubscribe', 'POST', { token: TOKEN })
    );
    expect(res.status).toBe(200);
    expect(db.subscriber.deleteMany).toHaveBeenCalledWith({
      where: { token: TOKEN },
    });
  });

  it.each([true, false])('a super admin can set it to %s', async (enabled) => {
    db.siteSettings.upsert.mockResolvedValue({});
    const res = await updateSettings(
      jsonRequest('/api/newsletters/settings', 'PUT', { enabled }, asSuper)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enabled });
    expect(db.siteSettings.upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      create: { id: 1, newsletterEnabled: enabled },
      update: { newsletterEnabled: enabled },
    });
  });

  it('an organisation admin cannot switch it', async () => {
    const res = await updateSettings(
      jsonRequest(
        '/api/newsletters/settings',
        'PUT',
        { enabled: true },
        asUser('ADMIN', 2)
      )
    );
    expect(res.status).toBe(403);
    expect(db.siteSettings.upsert).not.toHaveBeenCalled();
  });

  it.each([{ enabled: 'yes' }, {}, undefined])(
    'refuses an invalid value: %j',
    async (body) => {
      const res = await updateSettings(
        jsonRequest('/api/newsletters/settings', 'PUT', body, asSuper)
      );
      expect(res.status).toBe(400);
      expect(db.siteSettings.upsert).not.toHaveBeenCalled();
    }
  );
});

describe('sign-up rate limit', () => {
  it('answers 429 when one address signs up too often', async () => {
    limits.hitLimit.mockResolvedValue(120);
    const res = await subscribe(
      jsonRequest('/api/newsletter/subscribe', 'POST', {
        email: 'maria@example.com',
      })
    );
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('120');
    expect(limits.hitLimit.mock.calls[0][0]).toBe('newsletter');
    expect(db.subscriber.findUnique).not.toHaveBeenCalled();
  });
});
