// /api/newsletters/:id (super admins only)
// GET    one newsletter with its editor blocks and HTML, for editing
// PUT    replace subject and content; the HTML is sanitised again
// DELETE delete it

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { logNewsletterEvent, sanitizeNewsletterHtml } from '@/lib/newsletter';
import { IdSchema, NewsletterSchema } from '@/lib/schemas/newsletter';
import {
  isPrismaError,
  notFound,
  readJson,
  serverError,
  validationError,
} from '@/lib/route-errors';

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = 'Newsletter not found';

const newsletterSelect = {
  id: true,
  subject: true,
  content: true,
  html: true,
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
    const newsletter = await prisma.newsletter.update({
      where: { id: id.data },
      data: {
        subject,
        content: content as object[],
        html: sanitizeNewsletterHtml(html),
      },
      select: newsletterSelect,
    });
    logNewsletterEvent('updated', {
      newsletterId: newsletter.id,
      userId: auth.user.userId,
    });
    return NextResponse.json(newsletter);
  } catch (error) {
    if (isPrismaError(error, 'P2025')) return notFound(NOT_FOUND);
    return serverError('Update newsletter', error);
  }
}

export async function DELETE(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound(NOT_FOUND);

  try {
    const { count } = await prisma.newsletter.deleteMany({
      where: { id: id.data },
    });
    if (count === 0) return notFound(NOT_FOUND);
    logNewsletterEvent('deleted', {
      newsletterId: id.data,
      userId: auth.user.userId,
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return serverError('Delete newsletter', error);
  }
}
