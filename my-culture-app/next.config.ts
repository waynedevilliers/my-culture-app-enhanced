import type { NextConfig } from 'next';
import { SECURITY_HEADERS } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  // Do not advertise the framework in every response.
  poweredByHeader: false,

  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },

  // The footer used to link to /privacy; keep old links working.
  async redirects() {
    return [
      { source: '/privacy', destination: '/datenschutz', permanent: true },
    ];
  },
};

export default nextConfig;
