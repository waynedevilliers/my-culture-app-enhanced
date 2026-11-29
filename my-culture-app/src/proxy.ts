// Proxy (Next.js 16, formerly middleware): request authentication and authorization

import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, extractTokenFromHeader } from './lib/auth';
import type { Role } from './lib/types';
import {
  COMING_SOON_PATH,
  isComingSoon,
  isOpenInComingSoon,
} from './lib/site-mode';
import { loadSession } from './lib/session';

const ALL_ROLES: Role[] = ['USER', 'ADMIN', 'MODERATOR', 'SUPER_ADMIN'];

// Route prefixes that need a login, and the roles allowed on them.
// The first matching prefix wins, so list more specific prefixes first.
// Routes that mix public and admin access (e.g. /api/organizations) are not
// listed: their handlers check the role with requireRole from lib/authz.ts.
export const PROTECTED_ROUTES: ReadonlyArray<[prefix: string, roles: Role[]]> =
  [
    ['/api/auth/me', ALL_ROLES],
    ['/api/admin', ['ADMIN', 'SUPER_ADMIN']],
    ['/api/moderator', ['MODERATOR', 'ADMIN', 'SUPER_ADMIN']],
    ['/api/user', ALL_ROLES],
    ['/api/users', ALL_ROLES],
    ['/api/file', ['ADMIN', 'SUPER_ADMIN']],
    ['/api/certificates', ['ADMIN', 'SUPER_ADMIN']],
    // Newsletters are written and sent by grow only. The public sign-up,
    // confirm and unsubscribe routes are under /api/newsletter (singular).
    ['/api/newsletters', ['SUPER_ADMIN']],
    ['/api/subscribers', ['SUPER_ADMIN']],
  ];

// Headers the proxy sets for route handlers. Clients must never set them.
export const USER_HEADERS = [
  'x-user-id',
  'x-user-email',
  'x-user-role',
] as const;

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function findRequiredRoles(pathname: string): Role[] | undefined {
  return PROTECTED_ROUTES.find(([prefix]) =>
    matchesPrefix(pathname, prefix)
  )?.[1];
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith('/api/');

  if (isComingSoon()) {
    // Production before launch: no data and no actions. Previews and local
    // development call their own API, so nothing they need is closed here.
    if (isApi) {
      return NextResponse.json(
        { error: 'Not available yet' },
        { status: 503, headers: { 'X-Robots-Tag': 'noindex, nofollow' } }
      );
    }
    // Holding page for every page except the legal pages. A rewrite, so no
    // site content is sent and the address stays the same.
    const response = isOpenInComingSoon(pathname)
      ? NextResponse.next()
      : NextResponse.rewrite(new URL(COMING_SOON_PATH, request.url));
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  }

  // Pages are public outside coming-soon mode; the rest is about the API.
  if (!isApi) return NextResponse.next();

  // Drop any user headers sent by the client, on every request, so route
  // handlers can trust them.
  const requestHeaders = new Headers(request.headers);
  for (const header of USER_HEADERS) {
    requestHeaders.delete(header);
  }

  const token = extractTokenFromHeader(request.headers.get('Authorization'));
  // Role and account come from the database, not from the token.
  const session = token ? await loadSession(verifyToken(token)) : null;
  const requiredRoles = findRequiredRoles(request.nextUrl.pathname);

  if (requiredRoles) {
    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized - Missing token' },
        { status: 401 }
      );
    }
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      );
    }
    if (!requiredRoles.includes(session.role)) {
      return NextResponse.json(
        { error: 'Forbidden - Insufficient permissions' },
        { status: 403 }
      );
    }
  }

  // Pass a verified user to route handlers on the request, not the response.
  // On routes that are not listed above, handlers decide with requireRole.
  if (session) {
    requestHeaders.set('x-user-id', String(session.userId));
    requestHeaders.set('x-user-email', session.email);
    requestHeaders.set('x-user-role', session.role);
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  // API routes, and pages for coming-soon mode. Next.js internals and files
  // with an extension (images, fonts, favicon) are left out.
  matcher: ['/api/:path*', '/((?!api/|_next/|.*\\..*).*)'],
};
