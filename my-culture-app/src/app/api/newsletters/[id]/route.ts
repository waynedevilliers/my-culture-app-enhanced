// /api/newsletters/:id (super admins only)
// GET    one newsletter with its editor blocks and HTML, for editing
// PUT    replace subject and content; the HTML is sanitised again. Refused
//        (409 locked) once sending has started.
// DELETE delete it; refused (409 sending) while a send is still running

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { logNewsletterEvent, sanitizeNewsletterHtml } from '@/lib/newsletter';
import { IdSchema, NewsletterSchema } from '@/lib/schemas/newsletter';
import {
  notFound,
  refused,
  readJson,
  serverError,
  validationError,
} from '@/lib/route-errors';

type Context = { params: Promise<{ id: string }> };

const exists = async (id: number) =>
  (await prisma.newsletter.count({ where: { id } })) > 0;

const NOT_FOUND = 'Newsletter not found';

const newsletterSelect = {
  id: true,
  subject: true,
  content: true,
  html: true,
  sendStartedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function GET(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound(NOT_FOUND);

  try {
    const newsletter = await prisma.newsletter.findUnique({
      where: { id: id.data },
      select: newsletterSelect,
    });
    if (!newsletter) return notFound(NOT_FOUND);
    return NextResponse.json(newsletter);
  } catch (error) {
    return serverError('Get newsletter', error);
  }
}

export async function PUT(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound(NOT_FOUND);

  const parsed = NewsletterSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);
  const { subject, content, html } = parsed.data;

  try {
    // Only drafts: what was sent stays as it was sent.
    const { count } = await prisma.newsletter.updateMany({
      where: { id: id.data, sendStartedAt: null },
      data: {
        subject,
        content: content as object[],
        html: sanitizeNewsletterHtml(html),
      },
    });
    if (count === 0) {
      return (await exists(id.data))
        ? refused('locked', 'A newsletter that was sent cannot be changed.')
        : notFound(NOT_FOUND);
    }
    const newsletter = await prisma.newsletter.findUnique({
      where: { id: id.data },
      select: newsletterSelect,
    });
    if (!newsletter) return notFound(NOT_FOUND);
    logNewsletterEvent('updated', {
      newsletterId: newsletter.id,
      userId: auth.user.userId,
    });
    return NextResponse.json(newsletter);
  } catch (error) {
    return serverError('Update newsletter', error);
  }
}

export async function DELETE(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound(NOT_FOUND);

  try {
    // Drafts and finished sends; not while emails are still going out.
    const { count } = await prisma.newsletter.deleteMany({
      where: {
        id: id.data,
        OR: [{ sendStartedAt: null }, { sentAt: { not: null } }],
      },
    });
    if (count === 0) {
      return (await exists(id.data))
        ? refused('sending', 'Finish sending before deleting the newsletter.')
        : notFound(NOT_FOUND);
    }
    logNewsletterEvent('deleted', {
      newsletterId: id.data,
      userId: auth.user.userId,
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return serverError('Delete newsletter', error);
  }
}
