// POST /api/newsletter/subscribe (public): sign up with an email address.
// Double opt-in: the address only receives newsletters after it is confirmed
// through the link in the confirmation email.
//
// The answer is the same whether the address is new, waiting for
// confirmation or already subscribed, so nobody can find out who subscribes.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendMail } from '@/lib/email';
import {
  confirmationMail,
  confirmationRecentlySent,
  confirmationValidSince,
  confirmUrl,
  logNewsletterEvent,
  NEWSLETTER_OFF,
  newSubscriberToken,
} from '@/lib/newsletter';
import { SubscribeSchema } from '@/lib/schemas/newsletter';
import { clientAddress, hitLimit, tooManyRequests } from '@/lib/rate-limit';
import { isNewsletterEnabled } from '@/lib/settings';
import {
  gone,
  isPrismaError,
  readJson,
  serverError,
  validationError,
} from '@/lib/route-errors';

const accepted = () =>
  NextResponse.json({
    message:
      'Thank you. Please check your inbox and confirm your subscription.',
  });

export async function POST(req: Request) {
  const wait = await hitLimit('newsletter', clientAddress(req));
  if (wait) return tooManyRequests(wait);

  const parsed = SubscribeSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);
  const { email, language, website } = parsed.data;

  // A bot filled in the hidden field: answer as usual, store nothing.
  if (website) return accepted();

  try {
    if (!(await isNewsletterEnabled())) return gone(NEWSLETTER_OFF);

    const now = new Date();
    // Unconfirmed sign-ups are not kept longer than their link is valid.
    await prisma.subscriber.deleteMany({
      where: {
        confirmedAt: null,
        confirmationSentAt: { lt: confirmationValidSince(now) },
      },
    });

    const existing = await prisma.subscriber.findUnique({
      where: { email },
      select: { id: true, confirmedAt: true, confirmationSentAt: true },
    });
    if (existing?.confirmedAt) return accepted();
    // Limits how often a stranger can make the app email someone.
    if (
      existing &&
      confirmationRecentlySent(existing.confirmationSentAt, now)
    ) {
      return accepted();
    }

    // A new token each time: an earlier confirmation link stops working.
    const token = newSubscriberToken();
    const subscriber = existing
      ? await prisma.subscriber.update({
          where: { id: existing.id },
          data: { token, confirmationSentAt: now },
          select: { id: true },
        })
      : await prisma.subscriber.create({
          data: { email, token, confirmationSentAt: now },
          select: { id: true },
        });

    const sent = await sendMail(
      confirmationMail({ to: email, language, link: confirmUrl(req, token) })
    );
    logNewsletterEvent(sent ? 'confirmation_sent' : 'confirmation_not_sent', {
      subscriberId: subscriber.id,
    });
    return accepted();
  } catch (error) {
    // Two sign-ups for the same address at the same moment.
    if (isPrismaError(error, 'P2002')) return accepted();
    return serverError('Newsletter sign-up', error);
  }
}
