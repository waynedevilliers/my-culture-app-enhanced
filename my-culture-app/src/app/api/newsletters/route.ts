// /api/newsletters (super admins only)
// GET  newsletters, newest first, paginated and searchable by subject
// POST create a newsletter; its HTML is sanitised before it is stored

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getPaginationParams } from '@/lib/api';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { logNewsletterEvent, sanitizeNewsletterHtml } from '@/lib/newsletter';
import { NewsletterSchema } from '@/lib/schemas/newsletter';
import { readJson, serverError, validationError } from '@/lib/route-errors';

const newsletterListSelect = {
  id: true,
  subject: true,
  sendStartedAt: true,
  recipientCount: true,
  sentAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function GET(req: Request) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const query = new URL(req.url).searchParams;
  const { page, limit, skip } = getPaginationParams(
    query.get('page') ?? undefined,
    query.get('limit') ?? undefined
  );
  const search = (query.get('search') ?? '').trim().slice(0, 100);
  const where = search
    ? { subject: { contains: search, mode: 'insensitive' as const } }
    : {};

  try {
    const [results, totalCount] = await Promise.all([
      prisma.newsletter.findMany({
        where,
        select: newsletterListSelect,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.newsletter.count({ where }),
    ]);
    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      totalCount,
      totalPages,
      currentPage: page,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
      results,
    });
  } catch (error) {
    return serverError('List newsletters', error);
  }
}

export async function POST(req: Request) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const parsed = NewsletterSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);
  const { subject, content, html } = parsed.data;

  try {
    const newsletter = await prisma.newsletter.create({
      data: {
        subject,
        content: content as object[],
        html: sanitizeNewsletterHtml(html),
        createdById: auth.user.userId,
      },
      select: newsletterListSelect,
    });
    logNewsletterEvent('created', {
      newsletterId: newsletter.id,
      userId: auth.user.userId,
    });
    return NextResponse.json(newsletter, { status: 201 });
  } catch (error) {
    return serverError('Create newsletter', error);
  }
}
