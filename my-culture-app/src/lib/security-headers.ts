// HTTP security headers sent with every response (see next.config.ts).
//
// The Content-Security-Policy only sets directives that cannot break the
// app: no framing, no <base> or plugin tricks, forms post only to this site.
// A script-src/img-src policy needs nonces for Next.js inline scripts and a
// list of image hosts (Vercel Blob); that is a separate step.

export const SECURITY_HEADERS = [
  {
    key: 'Content-Security-Policy',
    value:
      "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  // Older browsers that do not know frame-ancestors.
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  // Browsers ignore this over plain http, so local development is unaffected.
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains',
  },
];
