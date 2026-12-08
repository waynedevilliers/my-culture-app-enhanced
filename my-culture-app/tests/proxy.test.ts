import { describe, expect, it, vi } from 'vitest';

// Accounts as stored in the database. tokenFor() registers the account it
// signs for, so the proxy's database lookup finds a matching user.
const accounts = vi.hoisted(
  () =>
    new Map<
      number,
      { id: number; email: string; role: string; tokenVersion: number }
    >()
);
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(
        async ({ where }: { where: { id: number } }) =>
          accounts.get(where.id) ?? null
      ),
    },
  },
}));
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';
import { generateToken } from '@/lib/auth';
import type { Role } from '@/lib/types';

const tokenFor = (role: Role, id = 5) => {
  const email = `${role.toLowerCase()}@example.com`;
  accounts.set(id, { id, email, role, tokenVersion: 0 });
  return generateToken({ id, email, role });
};

const makeRequest = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(new URL(path, 'http://localhost:3000'), { headers });

/** Headers the proxy forwards to the route handler. */
const forwarded = (res: Response, name: string) =>
  res.headers.get(`x-middleware-request-${name}`);

describe('proxy', () => {
  describe('public routes', () => {
    it.each(['/api/health', '/api/auth/login'])(
      'lets %s through without a token',
      async (path) => {
        const res = await proxy(makeRequest(path));
        expect(res.status).toBe(200);
        expect(res.headers.get('x-middleware-next')).toBe('1');
      }
    );

    it('strips user headers a client tries to send', async () => {
      const res = await proxy(
        makeRequest('/api/health', {
          'x-user-id': '1',
          'x-user-role': 'SUPER_ADMIN',
          'x-user-email': 'x@example.com',
        })
      );
      expect(forwarded(res, 'x-user-id')).toBeNull();
      expect(forwarded(res, 'x-user-role')).toBeNull();
      expect(forwarded(res, 'x-user-email')).toBeNull();
    });
  });

  describe('protected routes', () => {
    it('returns 401 without a token', async () => {
      const res = await proxy(makeRequest('/api/auth/me'));
      expect(res.status).toBe(401);
      await expect(res.json()).resolves.toEqual({
        error: 'Unauthorized - Missing token',
      });
    });

    it('returns 401 with an invalid token', async () => {
      const res = await proxy(
        makeRequest('/api/auth/me', { Authorization: 'Bearer not.a.token' })
      );
      expect(res.status).toBe(401);
    });

    it('forwards the user to the route handler on the request, not the response', async () => {
      const res = await proxy(
        makeRequest('/api/auth/me', {
          Authorization: `Bearer ${tokenFor('ADMIN', 42)}`,
        })
      );

      expect(res.status).toBe(200);
      expect(forwarded(res, 'x-user-id')).toBe('42');
      expect(forwarded(res, 'x-user-email')).toBe('admin@example.com');
      expect(forwarded(res, 'x-user-role')).toBe('ADMIN');
      // Not exposed to the browser.
      expect(res.headers.get('x-user-id')).toBeNull();
      expect(res.headers.get('x-user-role')).toBeNull();
    });

    it("replaces spoofed user headers with the token's values", async () => {
      const res = await proxy(
        makeRequest('/api/auth/me', {
          Authorization: `Bearer ${tokenFor('ADMIN', 42)}`,
          'x-user-id': '1',
          'x-user-role': 'SUPER_ADMIN',
        })
      );
      expect(forwarded(res, 'x-user-id')).toBe('42');
      expect(forwarded(res, 'x-user-role')).toBe('ADMIN');
    });

    it('returns 403 when the role is not allowed', async () => {
      const res = await proxy(
        makeRequest('/api/file/upload', {
          Authorization: `Bearer ${tokenFor('USER')}`,
        })
      );
      expect(res.status).toBe(403);
      await expect(res.json()).resolves.toEqual({
        error: 'Forbidden - Insufficient permissions',
      });
    });

    it.each<Role>(['ADMIN', 'SUPER_ADMIN'])(
      'allows %s on upload',
      async (role) => {
        const res = await proxy(
          makeRequest('/api/file/upload', {
            Authorization: `Bearer ${tokenFor(role)}`,
          })
        );
        expect(res.status).toBe(200);
      }
    );

    it.each([
      '/api/auth/logout',
      '/api/users',
      '/api/users/3',
      '/api/certificates',
      '/api/file/upload',
      '/api/newsletters',
      '/api/newsletters/1',
      '/api/subscribers',
    ])('protects %s', async (path) => {
      expect((await proxy(makeRequest(path))).status).toBe(401);
    });

    it.each(['/api/file/upload', '/api/certificates/abc/send'])(
      'refuses a USER on %s',
      async (path) => {
        const res = await proxy(
          makeRequest(path, {
            Authorization: `Bearer ${tokenFor('USER')}`,
          })
        );
        expect(res.status).toBe(403);
      }
    );

    it.each([
      '/api/newsletters',
      '/api/newsletters/1',
      '/api/newsletters/settings',
      '/api/newsletters/1/send',
      '/api/newsletters/1/send/batch',
      '/api/newsletters/1/test',
      '/api/newsletters/1/copy',
      '/api/subscribers/1',
    ])('refuses an organisation admin on %s', async (path) => {
      const res = await proxy(
        makeRequest(path, {
          Authorization: `Bearer ${tokenFor('ADMIN')}`,
        })
      );
      expect(res.status).toBe(403);
    });

    it('allows a super admin on the newsletter routes', async () => {
      const res = await proxy(
        makeRequest('/api/newsletters', {
          Authorization: `Bearer ${tokenFor('SUPER_ADMIN')}`,
        })
      );
      expect(res.status).toBe(200);
    });
  });

  describe('public newsletter routes', () => {
    it.each([
      '/api/newsletter/subscribe',
      '/api/newsletter/confirm',
      '/api/newsletter/unsubscribe',
      `/api/newsletter/unsubscribe/${'T'.repeat(32)}`,
      '/api/newsletter/status',
    ])('lets %s through without a token', async (path) => {
      expect((await proxy(makeRequest(path))).status).toBe(200);
    });
  });

  describe('routes whose handlers check the role', () => {
    it.each([
      '/api/organizations',
      '/api/organizations/1',
      '/api/organizations/published',
      '/api/organizations/apply',
    ])('lets %s through without a token', async (path) => {
      expect((await proxy(makeRequest(path))).status).toBe(200);
    });

    it('forwards a verified user so the handler can check the role', async () => {
      const res = await proxy(
        makeRequest('/api/organizations', {
          Authorization: `Bearer ${tokenFor('ADMIN', 8)}`,
        })
      );
      expect(forwarded(res, 'x-user-id')).toBe('8');
      expect(forwarded(res, 'x-user-role')).toBe('ADMIN');
    });

    it('forwards nothing for an invalid token, and strips spoofed headers', async () => {
      const res = await proxy(
        makeRequest('/api/organizations', {
          Authorization: 'Bearer forged.token.value',
          'x-user-id': '1',
          'x-user-role': 'SUPER_ADMIN',
        })
      );
      expect(res.status).toBe(200);
      expect(forwarded(res, 'x-user-id')).toBeNull();
      expect(forwarded(res, 'x-user-role')).toBeNull();
    });

    it('does not treat a longer path as the same prefix', async () => {
      expect((await proxy(makeRequest('/api/filesystem'))).status).toBe(200);
    });
  });

  describe('role and account come from the database', () => {
    const asSuperAdmin = (id: number) => ({
      Authorization: `Bearer ${tokenFor('SUPER_ADMIN', id)}`,
    });

    it('a demoted super admin is treated with the stored role', async () => {
      const headers = asSuperAdmin(70);
      accounts.set(70, { ...accounts.get(70)!, role: 'ADMIN' });
      const res = await proxy(makeRequest('/api/newsletters', headers));
      expect(res.status).toBe(403);
      const forwarded = await proxy(makeRequest('/api/users/3', headers));
      expect(forwarded.headers.get('x-middleware-request-x-user-role')).toBe(
        'ADMIN'
      );
    });

    it('a deleted user is refused', async () => {
      const headers = asSuperAdmin(71);
      accounts.delete(71);
      expect((await proxy(makeRequest('/api/users', headers))).status).toBe(
        401
      );
      const open = await proxy(makeRequest('/api/organizations', headers));
      expect(open.headers.get('x-middleware-request-x-user-id')).toBeNull();
    });

    it('a token from before a password change is refused', async () => {
      const headers = asSuperAdmin(72);
      accounts.set(72, { ...accounts.get(72)!, tokenVersion: 1 });
      expect((await proxy(makeRequest('/api/users', headers))).status).toBe(
        401
      );
    });

    it('a token with the current version is accepted', async () => {
      accounts.set(73, {
        id: 73,
        email: 'v@example.com',
        role: 'SUPER_ADMIN',
        tokenVersion: 2,
      });
      const token = generateToken({
        id: 73,
        email: 'v@example.com',
        role: 'SUPER_ADMIN',
        tokenVersion: 2,
      });
      const res = await proxy(
        makeRequest('/api/users', { Authorization: `Bearer ${token}` })
      );
      expect(res.headers.get('x-middleware-next')).toBe('1');
    });
  });
});
