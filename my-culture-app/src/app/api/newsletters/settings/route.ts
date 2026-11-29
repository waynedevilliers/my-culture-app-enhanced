// PUT /api/newsletters/settings (super admins only): { enabled } switches the
// newsletter on or off on the website. Subscribers and newsletters are kept.

import { NextResponse } from 'next/server';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { logNewsletterEvent } from '@/lib/newsletter';
import { NewsletterSettingsSchema } from '@/lib/schemas/newsletter';
import { setNewsletterEnabled } from '@/lib/settings';
import { readJson, serverError, validationError } from '@/lib/route-errors';

export async function PUT(req: Request) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const parsed = NewsletterSettingsSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationError(parsed.error);
  const { enabled } = parsed.data;

  try {
    await setNewsletterEnabled(enabled);
    logNewsletterEvent(enabled ? 'enabled' : 'disabled', {
      userId: auth.user.userId,
    });
    return NextResponse.json({ enabled });
  } catch (error) {
    return serverError('Newsletter settings', error);
  }
}
