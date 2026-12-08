// Next.js calls onRequestError for every error a page, layout or route
// handler does not catch itself. It is logged as one JSON line, like
// logServerError in src/lib/route-errors.ts.
//
// The route pattern is logged (`/certificates/[code]`), never the real
// address: certificate and newsletter links carry private codes. `digest`
// is the code the error page shows to the visitor ("Fehlercode"), so a
// report from a visitor leads to this line.

import type { Instrumentation } from 'next';

/**
 * Runs once when the server starts. Off Vercel, links in emails
 * (certificates, set password, newsletter) need APP_URL; without it they
 * point to the address the server itself sees, often localhost.
 */
export function register() {
  if (
    process.env.NODE_ENV === 'production' &&
    !process.env.VERCEL &&
    !process.env.APP_URL
  ) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        context: 'Startup',
        message:
          'APP_URL is not set: links in emails will use the address the server sees (for example http://localhost:3000). Set APP_URL to the public address.',
      })
    );
  }
}

export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context
) => {
  const err = error as Error & { digest?: string };
  console.error(
    JSON.stringify({
      level: 'error',
      context: 'Unhandled request error',
      method: request.method,
      route: context.routePath,
      routeType: context.routeType,
      digest: err.digest,
      message: err.message,
      stack: err.stack,
    })
  );
};
