// POST /api/newsletters/:id/send/batch (super admins only): send the next
// batch and return the progress. The dashboard calls it until `done`.

import { NextResponse } from 'next/server';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { logNewsletterEvent } from '@/lib/newsletter';
import { sendBatch } from '@/lib/newsletter-sending';
import { IdSchema } from '@/lib/schemas/newsletter';
import { isNewsletterEnabled } from '@/lib/settings';
import { notFound, refused, serverError } from '@/lib/route-errors';

// One batch talks to the SMTP server for every email in it.
export const maxDuration = 60;

type Context = { params: Promise<{ id: string }> };

export async function POST(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound('Newsletter not found');

  try {
    // Switching the newsletter off also pauses a send that is running.
    if (!(await isNewsletterEnabled())) {
      return refused('newsletter_off', 'Switch the newsletter on first.');
    }

    const result = await sendBatch(req, id.data);
    if (result.status === 'not_found') return notFound('Newsletter not found');
    if (result.status === 'not_started') {
      return refused('not_started', 'Sending has not been started.');
    }
    if (!('progress' in result)) {
      return refused('no_smtp', 'Email sending is not set up.');
    }
    if (result.progress.done) {
      logNewsletterEvent('send_finished', {
        newsletterId: id.data,
        sent: result.progress.sent,
        failed: result.progress.failed,
        skipped: result.progress.skipped,
      });
    }
    return NextResponse.json(result.progress);
  } catch (error) {
    return serverError('Send newsletter batch', error);
  }
}
