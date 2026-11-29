// Coming-soon mode: production shows only the holding page and the legal
// pages; the API is closed. With the mode off nothing changes.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// The proxy loads the session from the database; no test here sends a token,
// so the lookup is never reached. Mocked so no database client is needed.
vi.mock('@/lib/prisma', () => ({
  prisma: { user: { findUnique: vi.fn(async () => null) } },
}));
import { proxy } from '@/proxy';
import { isComingSoon, isOpenInComingSoon } from '@/lib/site-mode';
import robots from '@/app/robots';

const request = (path: string) =>
  new NextRequest(new URL(path, 'http://localhost:3000'));

/** Where a rewrite sends the request, or null when it passes through. */
const rewrittenTo = (res: Response) => {
  const target = res.headers.get('x-middleware-rewrite');
  return target ? new URL(target).pathname : null;
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isComingSoon', () => {
  it('is on only for the exact value "true"', () => {
    expect(isComingSoon({ COMING_SOON: 'true' })).toBe(true);
    for (const value of [undefined, '', 'false', '1', 'TRUE']) {
      expect(isComingSoon({ COMING_SOON: value })).toBe(false);
    }
  });
});

describe('isOpenInComingSoon', () => {
  it.each(['/coming-soon', '/impressum', '/datenschutz', '/impressum/'])(
    'keeps %s reachable',
    async (path) => {
      expect(isOpenInComingSoon(path)).toBe(true);
    }
  );

  it.each([
    '/',
    '/organizations',
    '/organization/1',
    '/join-us',
    '/dashboard/home',
    '/profile',
    '/certificates/abcDEF123_-abcDEF123_-abcDEF1234',
    '/set-password',
    '/impressum-old',
  ])('hides %s', async (path) => {
    expect(isOpenInComingSoon(path)).toBe(false);
  });
});

describe('proxy in coming-soon mode', () => {
  it.each([
    '/',
    '/organizations',
    '/join-us',
    '/dashboard/home',
    '/certificates/abcDEF123_-abcDEF123_-abcDEF1234',
    '/set-password',
  ])('shows the holding page for %s, marked noindex', async (path) => {
    vi.stubEnv('COMING_SOON', 'true');
    const res = await proxy(request(path));
    expect(rewrittenTo(res)).toBe('/coming-soon');
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });

  it.each(['/impressum', '/datenschutz'])(
    'lets %s through, still marked noindex',
    async (path) => {
      vi.stubEnv('COMING_SOON', 'true');
      const res = await proxy(request(path));
      expect(rewrittenTo(res)).toBeNull();
      expect(res.headers.get('x-middleware-next')).toBe('1');
      expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    }
  );

  it.each(['/api/health', '/api/organizations/published', '/api/auth/login'])(
    'closes the API: %s answers 503',
    async (path) => {
      vi.stubEnv('COMING_SOON', 'true');
      const res = await proxy(request(path));
      expect(res.status).toBe(503);
      expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    }
  );

  it('asks search engines to stay away', () => {
    vi.stubEnv('COMING_SOON', 'true');
    expect(robots().rules).toEqual({ userAgent: '*', disallow: '/' });
  });
});

describe('proxy with coming-soon mode off', () => {
  it.each(['/', '/organizations', '/join-us'])(
    'shows %s normally',
    async (path) => {
      vi.stubEnv('COMING_SOON', '');
      const res = await proxy(request(path));
      expect(rewrittenTo(res)).toBeNull();
      expect(res.headers.get('x-robots-tag')).toBeNull();
    }
  );

  it('leaves the API to the normal auth rules', async () => {
    vi.stubEnv('COMING_SOON', '');
    expect(
      (await proxy(request('/api/health'))).headers.get('x-middleware-next')
    ).toBe('1');
    expect((await proxy(request('/api/certificates'))).status).toBe(401);
  });

  it('allows search engines', () => {
    vi.stubEnv('COMING_SOON', '');
    expect(robots().rules).toEqual({ userAgent: '*', allow: '/' });
  });
});
