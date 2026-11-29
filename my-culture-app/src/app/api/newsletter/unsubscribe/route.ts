// POST /api/newsletter/unsubscribe (public): { token } from the link in a
// newsletter or the confirmation email. Deletes the subscriber; the answer is
// the same when the address was already removed.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logNewsletterEvent } from '@/lib/newsletter';
import { SubscriberTokenSchema } from '@/lib/schemas/newsletter';
import { readJson, serverError, validationError } from '@/lib/route-errors';

export async function POST(req: Request) {
  const parsed = SubscriberTokenSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);

  try {
    const { count } = await prisma.subscriber.deleteMany({
      where: { token: parsed.data.token },
    });
    if (count > 0) logNewsletterEvent('unsubscribed');
    return NextResponse.json({
      message: 'You have been unsubscribed and your address deleted.',
    });
  } catch (error) {
    return serverError('Newsletter unsubscribe', error);
  }
}
