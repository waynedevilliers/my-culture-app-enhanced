// GET /api/subscribers (super admins only): newsletter subscribers, newest
// first, paginated and searchable by email. Tokens are never returned.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getPaginationParams } from '@/lib/api';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { serverError } from '@/lib/route-errors';
import { searchParam } from '@/lib/text-input';

export async function GET(req: Request) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const query = new URL(req.url).searchParams;
  const { page, limit, skip } = getPaginationParams(
    query.get('page') ?? undefined,
    query.get('limit') ?? undefined
  );
  const search = searchParam(query);
  const where = search
    ? { email: { contains: search, mode: 'insensitive' as const } }
    : {};

  try {
    const [results, totalCount, confirmedCount] = await Promise.all([
      prisma.subscriber.findMany({
        where,
        select: { id: true, email: true, confirmedAt: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.subscriber.count({ where }),
      prisma.subscriber.count({ where: { confirmedAt: { not: null } } }),
    ]);
    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      totalCount,
      confirmedCount,
      totalPages,
      currentPage: page,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
      results,
    });
  } catch (error) {
    return serverError('List subscribers', error);
  }
}
