// POST /api/newsletters/:id/send (super admins only): start sending to all
// confirmed subscribers. Locks the newsletter; the dashboard then calls
// /send/batch until nothing is left. Starting again only returns the progress.

import { NextResponse } from 'next/server';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { mailConfig } from '@/lib/email';
import { logNewsletterEvent } from '@/lib/newsletter';
import { startSending } from '@/lib/newsletter-sending';
import { IdSchema } from '@/lib/schemas/newsletter';
import { isNewsletterEnabled } from '@/lib/settings';
import { notFound, refused, serverError } from '@/lib/route-errors';

type Context = { params: Promise<{ id: string }> };

export async function POST(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound('Newsletter not found');

  try {
    if (!(await isNewsletterEnabled())) {
      return refused('newsletter_off', 'Switch the newsletter on first.');
    }
    if (!mailConfig()) {
      return refused('no_smtp', 'Email sending is not set up.');
    }

    const result = await startSending(id.data);
    if (result.status === 'not_found') return notFound('Newsletter not found');
    if (!('progress' in result)) {
      return refused('no_subscribers', 'There are no confirmed subscribers.');
    }
    if (result.status === 'started') {
      logNewsletterEvent('send_started', {
        newsletterId: id.data,
        userId: auth.user.userId,
        recipients: result.progress.total,
      });
    }
    return NextResponse.json(result.progress);
  } catch (error) {
    return serverError('Start newsletter sending', error);
  }
}
