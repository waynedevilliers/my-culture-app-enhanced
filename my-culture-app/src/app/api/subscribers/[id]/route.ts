// DELETE /api/subscribers/:id (super admins only): remove a subscriber, for
// example when someone asks by email to be deleted.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { logNewsletterEvent } from '@/lib/newsletter';
import { IdSchema } from '@/lib/schemas/newsletter';
import { notFound, serverError } from '@/lib/route-errors';

type Context = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound('Subscriber not found');

  try {
    const { count } = await prisma.subscriber.deleteMany({
      where: { id: id.data },
    });
    if (count === 0) return notFound('Subscriber not found');
    logNewsletterEvent('subscriber_deleted', {
      subscriberId: id.data,
      userId: auth.user.userId,
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return serverError('Delete subscriber', error);
  }
}
