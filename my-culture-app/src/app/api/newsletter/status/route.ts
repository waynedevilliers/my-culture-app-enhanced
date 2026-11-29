// GET /api/newsletter/status (public): whether the newsletter is switched on,
// so the footer knows whether to show the sign-up form.

import { NextResponse } from 'next/server';
import { isNewsletterEnabled } from '@/lib/settings';
import { serverError } from '@/lib/route-errors';

// Read on every request, so the switch takes effect at once.
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json(
      { enabled: await isNewsletterEnabled() },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return serverError('Newsletter status', error);
  }
}
