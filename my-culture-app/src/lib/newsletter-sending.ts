// Sending a newsletter in batches. Starting stores one delivery per confirmed
// subscriber and locks the newsletter; the dashboard then asks for one batch
// at a time until nothing is left. Works without a background job, so it runs
// the same on Vercel and on a self-hosted server.

import { appUrl } from './app-url';
import { createMailer } from './email';
import {
  newsletterMail,
  oneClickUnsubscribeUrl,
  unsubscribeUrl,
} from './newsletter';
import { prisma } from './prisma';

/** Emails per batch request; small enough for a serverless time limit. */
export const BATCH_SIZE = 10;

/** Tries per email before it counts as failed. */
const MAX_ATTEMPTS = 3;

/**
 * A delivery claimed by a batch that never finished (closed tab, timeout)
 * is tried again after this many minutes.
 */
const STALE_CLAIM_MINUTES = 15;

interface SendProgress {
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  /** Still to send, including deliveries claimed by a running batch. */
  remaining: number;
  done: boolean;
}

async function sendProgress(newsletterId: number): Promise<SendProgress> {
  const groups = await prisma.newsletterDelivery.groupBy({
    by: ['status'],
    where: { newsletterId },
    _count: { _all: true },
  });
  const count = (status: string) =>
    groups.find((group) => group.status === status)?._count._all ?? 0;
  const progress = {
    sent: count('sent'),
    failed: count('failed'),
    skipped: count('skipped'),
    remaining: count('pending') + count('sending'),
  };
  return {
    ...progress,
    total:
      progress.sent + progress.failed + progress.skipped + progress.remaining,
    done: progress.remaining === 0,
  };
}

export type StartResult =
  | { status: 'started' | 'already_started'; progress: SendProgress }
  | { status: 'not_found' | 'no_subscribers' };

/**
 * Lock the newsletter and create one delivery per confirmed subscriber, in
 * one transaction. Starting twice (double click, second tab) does nothing
 * the second time.
 */
export async function startSending(newsletterId: number): Promise<StartResult> {
  const newsletter = await prisma.newsletter.findUnique({
    where: { id: newsletterId },
    select: { sendStartedAt: true },
  });
  if (!newsletter) return { status: 'not_found' };
  if (newsletter.sendStartedAt) {
    return {
      status: 'already_started',
      progress: await sendProgress(newsletterId),
    };
  }

  const subscribers = await prisma.subscriber.findMany({
    where: { confirmedAt: { not: null } },
    select: { id: true },
  });
  if (subscribers.length === 0) return { status: 'no_subscribers' };

  const started = await prisma.$transaction(async (tx) => {
    // Only the first of two simultaneous starts gets the lock.
    const { count } = await tx.newsletter.updateMany({
      where: { id: newsletterId, sendStartedAt: null },
      data: { sendStartedAt: new Date(), recipientCount: subscribers.length },
    });
    if (count === 0) return false;
    await tx.newsletterDelivery.createMany({
      data: subscribers.map((subscriber) => ({
        newsletterId,
        subscriberId: subscriber.id,
      })),
    });
    return true;
  });

  return {
    status: started ? 'started' : 'already_started',
    progress: await sendProgress(newsletterId),
  };
}

export type BatchResult =
  | { status: 'ok'; progress: SendProgress }
  | { status: 'not_found' | 'not_started' | 'no_smtp' };

/** Send the next batch of a newsletter whose sending has started. */
export async function sendBatch(
  req: Request,
  newsletterId: number
): Promise<BatchResult> {
  const newsletter = await prisma.newsletter.findUnique({
    where: { id: newsletterId },
    select: { subject: true, html: true, sendStartedAt: true, sentAt: true },
  });
  if (!newsletter) return { status: 'not_found' };
  if (!newsletter.sendStartedAt) return { status: 'not_started' };

  const mailer = createMailer();
  if (!mailer) return { status: 'no_smtp' };

  try {
    const now = new Date();
    const staleBefore = new Date(now.getTime() - STALE_CLAIM_MINUTES * 60_000);
    // Batches that never finished: try again, or give up after MAX_ATTEMPTS.
    await prisma.newsletterDelivery.updateMany({
      where: {
        newsletterId,
        status: 'sending',
        claimedAt: { lt: staleBefore },
        attempts: { gte: MAX_ATTEMPTS },
      },
      data: { status: 'failed' },
    });
    await prisma.newsletterDelivery.updateMany({
      where: {
        newsletterId,
        status: 'sending',
        claimedAt: { lt: staleBefore },
      },
      data: { status: 'pending' },
    });

    const batch = await prisma.newsletterDelivery.findMany({
      where: { newsletterId, status: 'pending' },
      orderBy: { id: 'asc' },
      take: BATCH_SIZE,
      select: {
        id: true,
        attempts: true,
        subscriber: {
          select: { email: true, token: true, confirmedAt: true },
        },
      },
    });

    const base = appUrl(req);
    for (const delivery of batch) {
      // Claim it, so a second tab sending at the same time skips it.
      const { count } = await prisma.newsletterDelivery.updateMany({
        where: { id: delivery.id, status: 'pending' },
        data: {
          status: 'sending',
          claimedAt: new Date(),
          attempts: { increment: 1 },
        },
      });
      if (count === 0) continue;

      const subscriber = delivery.subscriber;
      if (!subscriber?.confirmedAt) {
        // Unsubscribed or deleted since sending started.
        await prisma.newsletterDelivery.update({
          where: { id: delivery.id },
          data: { status: 'skipped' },
        });
        continue;
      }

      const sent = await mailer.send(
        newsletterMail({
          to: subscriber.email,
          subject: newsletter.subject,
          html: newsletter.html,
          base,
          unsubscribeLink: unsubscribeUrl(req, subscriber.token),
          oneClickLink: oneClickUnsubscribeUrl(req, subscriber.token),
        })
      );
      const attempts = delivery.attempts + 1;
      await prisma.newsletterDelivery.update({
        where: { id: delivery.id },
        data: sent
          ? { status: 'sent', sentAt: new Date() }
          : { status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending' },
      });
    }
  } finally {
    mailer.close();
  }

  const progress = await sendProgress(newsletterId);
  if (progress.done && !newsletter.sentAt) {
    await prisma.newsletter.updateMany({
      where: { id: newsletterId, sentAt: null },
      data: { sentAt: new Date() },
    });
  }
  return { status: 'ok', progress };
}
