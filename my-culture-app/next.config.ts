import type { NextConfig } from 'next';
import { SECURITY_HEADERS } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  // Do not advertise the framework in every response.
  poweredByHeader: false,

  async headers() {
    // Files in public/ have no hash in their name, so they are cached for a
    // day rather than for ever; a changed logo shows up the next day at the
    // latest. (/_next/static is cached for a year by Next.js itself.)
    const publicFiles = [
      {
        key: 'Cache-Control',
        value: 'public, max-age=86400, stale-while-revalidate=604800',
      },
    ];
    return [
      { source: '/:path*', headers: SECURITY_HEADERS },
      { source: '/logo/:file*', headers: publicFiles },
      { source: '/demo/:file*', headers: publicFiles },
    ];
  },

  // The footer used to link to /privacy; keep old links working.
  async redirects() {
    return [
      { source: '/privacy', destination: '/datenschutz', permanent: true },
    ];
  },
};

export default nextConfig;
