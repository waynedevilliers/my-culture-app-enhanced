// POST /api/newsletter/unsubscribe/:token (public): one-click unsubscribe
// (RFC 8058) from the List-Unsubscribe header of a newsletter. Mail clients
// send it without a page; it deletes the subscriber at once. Always answers
// 200, so it reveals nothing about the token.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logNewsletterEvent } from '@/lib/newsletter';
import { SubscriberTokenSchema } from '@/lib/schemas/newsletter';
import { serverError, validationError } from '@/lib/route-errors';

type Context = { params: Promise<{ token: string }> };

export async function POST(_req: Request, context: Context) {
  const parsed = SubscriberTokenSchema.safeParse({
    token: (await context.params).token,
  });
  if (!parsed.success) return validationError(parsed.error);

  try {
    const { count } = await prisma.subscriber.deleteMany({
      where: { token: parsed.data.token },
    });
    if (count > 0) logNewsletterEvent('unsubscribed', { oneClick: true });
    return new NextResponse(null, { status: 200 });
  } catch (error) {
    return serverError('Newsletter one-click unsubscribe', error);
  }
}
