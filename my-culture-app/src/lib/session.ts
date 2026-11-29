// The user behind a login token, as stored NOW. The token only proves who
// logged in; role and account state are read from the database on every
// request, so a demoted or deleted user loses access at once, and a password
// change (which raises tokenVersion) ends every older session.

import { prisma } from './prisma';
import type { JwtPayload, Role } from './types';

export interface SessionUser {
  userId: number;
  email: string;
  role: Role;
}

export async function loadSession(
  decoded: JwtPayload | null
): Promise<SessionUser | null> {
  if (!decoded || !Number.isInteger(decoded.userId)) return null;
  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { id: true, email: true, role: true, tokenVersion: true },
  });
  if (!user) return null;
  if (user.tokenVersion !== (decoded.tokenVersion ?? 0)) return null;
  return { userId: user.id, email: user.email, role: user.role as Role };
}
