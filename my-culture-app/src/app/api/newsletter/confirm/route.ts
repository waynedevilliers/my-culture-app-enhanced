// POST /api/newsletter/confirm (public): { token } from the confirmation
// email. A POST from the page's button, not a GET on the link, so mail
// scanners that open links cannot confirm a subscription.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  confirmationValidSince,
  logNewsletterEvent,
  NEWSLETTER_OFF,
} from '@/lib/newsletter';
import { SubscriberTokenSchema } from '@/lib/schemas/newsletter';
import { isNewsletterEnabled } from '@/lib/settings';
import {
  gone,
  notFound,
  readJson,
  serverError,
  validationError,
} from '@/lib/route-errors';

const INVALID =
  'This link is no longer valid. Please sign up again in the footer of the website.';

export async function POST(req: Request) {
  const parsed = SubscriberTokenSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);

  try {
    if (!(await isNewsletterEnabled())) return gone(NEWSLETTER_OFF);

    const subscriber = await prisma.subscriber.findUnique({
      where: { token: parsed.data.token },
      select: { id: true, confirmedAt: true, confirmationSentAt: true },
    });
    if (!subscriber) return notFound(INVALID);
    if (subscriber.confirmedAt) {
      return NextResponse.json({ message: 'Your subscription is confirmed.' });
    }
    if (subscriber.confirmationSentAt < confirmationValidSince()) {
      return notFound(INVALID);
    }

    await prisma.subscriber.update({
      where: { id: subscriber.id },
      data: { confirmedAt: new Date() },
    });
    logNewsletterEvent('confirmed', { subscriberId: subscriber.id });
    return NextResponse.json({ message: 'Your subscription is confirmed.' });
  } catch (error) {
    return serverError('Confirm newsletter subscription', error);
  }
}
