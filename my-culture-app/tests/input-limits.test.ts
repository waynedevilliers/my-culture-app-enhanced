// Input limits found by the security review: id range, password length and
// oversized uploads get a clear 4xx answer instead of a 500 or a misleading
// message.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ prisma: db }));
vi.mock('rate-limiter-flexible', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('rate-limiter-flexible')>();
  return { ...original, RateLimiterPrisma: original.RateLimiterMemory };
});

import { DELETE as removeUser } from '@/app/api/users/[id]/route';
import { POST as loginRoute } from '@/app/api/auth/login/route';
import { POST as uploadRoute } from '@/app/api/file/upload/route';
import { POST as applyRoute } from '@/app/api/organizations/apply/route';
import { IdSchema } from '@/lib/schemas/organization';
import { MAX_IMAGE_BYTES } from '@/lib/storage';
import { asUser, jsonRequest, params } from './helpers/requests';

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('ids', () => {
  it('accepts the largest database id and refuses anything above', () => {
    expect(IdSchema.safeParse('2147483647').success).toBe(true);
    expect(IdSchema.safeParse('2147483648').success).toBe(false);
  });

  it('answers 404, not 500, for an id beyond the database range', async () => {
    const res = await removeUser(
      jsonRequest(
        '/api/users/99999999999',
        'DELETE',
        undefined,
        asUser('SUPER_ADMIN')
      ),
      params('99999999999')
    );
    expect(res.status).toBe(404);
    expect(db.user.delete).not.toHaveBeenCalled();
  });
});

describe('login password length', () => {
  it('refuses a password over 200 characters before hashing it', async () => {
    const res = await loginRoute(
      jsonRequest('/api/auth/login', 'POST', {
        email: 'a@example.com',
        password: 'x'.repeat(201),
      })
    );
    expect(res.status).toBe(400);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });
});

describe('oversized uploads', () => {
  const tooLarge = String(MAX_IMAGE_BYTES * 2);

  it('the dashboard upload answers 413 with a clear message', async () => {
    const res = await uploadRoute(
      new Request('http://localhost:3000/api/file/upload', {
        method: 'POST',
        headers: { ...asUser('ADMIN'), 'content-length': tooLarge },
      })
    );
    expect(res.status).toBe(413);
    expect((await res.json()).message).toBe('Images can be at most 10 MB');
  });

  it('Join us answers 413 with a clear message', async () => {
    const res = await applyRoute(
      new Request('http://localhost:3000/api/organizations/apply', {
        method: 'POST',
        headers: {
          'content-length': tooLarge,
          'x-forwarded-for': '198.51.100.99',
        },
      })
    );
    expect(res.status).toBe(413);
    expect((await res.json()).message).toBe('Images can be at most 10 MB');
  });
});
