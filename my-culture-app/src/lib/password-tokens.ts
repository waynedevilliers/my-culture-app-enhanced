// One-time "set your password" links. The random token is only ever in the
// link; the database stores its SHA-256 hash, so a database leak does not
// reveal working links.

import { createHash, randomBytes } from 'crypto';
import { appUrl } from './app-url';
import { prisma } from './prisma';

export const PASSWORD_TOKEN_HOURS = 48;

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/** Create a new token for the user; earlier unused tokens stop working. */
/** `db` lets a caller create the token inside its own transaction. */
export async function createPasswordToken(
  userId: number,
  db: Pick<typeof prisma, 'passwordToken'> = prisma
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.passwordToken.deleteMany({ where: { userId, usedAt: null } });
  await db.passwordToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + PASSWORD_TOKEN_HOURS * 60 * 60 * 1000),
    },
  });
  return token;
}

export const setPasswordUrl = (req: Request, token: string) =>
  `${appUrl(req)}/set-password?token=${encodeURIComponent(token)}`;
