import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config';

describe('next.config headers', () => {
  it('caches the logo and demo images for a day, and keeps the security headers everywhere', async () => {
    const rules = await nextConfig.headers!();
    const cacheFor = (source: string) =>
      rules
        .find((rule) => rule.source === source)
        ?.headers.find((h) => h.key === 'Cache-Control')?.value;

    // No stale-while-revalidate: a changed logo must show up within a day.
    expect(cacheFor('/logo/:file*')).toBe('public, max-age=86400');
    expect(cacheFor('/demo/:file*')).toBe('public, max-age=86400');
    expect(
      rules.find((rule) => rule.source === '/:path*')?.headers.length
    ).toBeGreaterThan(0);
  });
});
