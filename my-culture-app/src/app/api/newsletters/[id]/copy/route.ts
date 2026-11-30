// POST /api/newsletters/:id/copy (super admins only): a new draft with the
// subject and content of a newsletter, typically one that was sent and is
// therefore locked.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { logNewsletterEvent } from '@/lib/newsletter';
import { IdSchema } from '@/lib/schemas/newsletter';
import { notFound, serverError } from '@/lib/route-errors';

type Context = { params: Promise<{ id: string }> };

const COPY_SUFFIX = ' (Kopie)';

export async function POST(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound('Newsletter not found');

  try {
    const original = await prisma.newsletter.findUnique({
      where: { id: id.data },
      select: { subject: true, content: true, html: true },
    });
    if (!original) return notFound('Newsletter not found');

    const subject =
      original.subject.slice(0, 255 - COPY_SUFFIX.length) + COPY_SUFFIX;
    const copy = await prisma.newsletter.create({
      data: {
        subject,
        content: original.content ?? [],
        html: original.html,
        createdById: auth.user.userId,
      },
      select: { id: true, subject: true },
    });
    logNewsletterEvent('copied', {
      newsletterId: copy.id,
      fromNewsletterId: id.data,
      userId: auth.user.userId,
    });
    return NextResponse.json(copy, { status: 201 });
  } catch (error) {
    return serverError('Copy newsletter', error);
  }
}
