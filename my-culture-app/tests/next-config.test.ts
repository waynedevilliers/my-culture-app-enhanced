import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config';

describe('next.config headers', () => {
  it('caches the logo and demo images for a day, and keeps the security headers everywhere', async () => {
    const rules = await nextConfig.headers!();
    const cacheFor = (source: string) =>
      rules
        .find((rule) => rule.source === source)
        ?.headers.find((h) => h.key === 'Cache-Control')?.value;

    expect(cacheFor('/logo/:file*')).toMatch(/max-age=86400/);
    expect(cacheFor('/demo/:file*')).toMatch(/max-age=86400/);
    expect(
      rules.find((rule) => rule.source === '/:path*')?.headers.length
    ).toBeGreaterThan(0);
  });
});
