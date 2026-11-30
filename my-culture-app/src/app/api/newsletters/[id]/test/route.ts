// POST /api/newsletters/:id/test (super admins only): send the newsletter to
// the logged-in super admin only, to check it in a real inbox. Works for
// drafts and while the newsletter is switched off; nothing is locked.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { appUrl } from '@/lib/app-url';
import { requireRole, SUPER_ADMIN_ONLY } from '@/lib/authz';
import { mailConfig, sendMail } from '@/lib/email';
import {
  logNewsletterEvent,
  newsletterMail,
  oneClickUnsubscribeUrl,
  unsubscribeUrl,
} from '@/lib/newsletter';
import { IdSchema } from '@/lib/schemas/newsletter';
import { notFound, refused, serverError } from '@/lib/route-errors';

type Context = { params: Promise<{ id: string }> };

// The test email shows the real footer; its unsubscribe link belongs to
// nobody and only shows "link not valid".
const TEST_TOKEN = 'test'.repeat(8);

export async function POST(req: Request, context: Context) {
  const auth = requireRole(req, SUPER_ADMIN_ONLY);
  if (auth.response) return auth.response;

  const id = IdSchema.safeParse((await context.params).id);
  if (!id.success) return notFound('Newsletter not found');

  try {
    if (!mailConfig()) {
      return refused('no_smtp', 'Email sending is not set up.');
    }
    const [newsletter, user] = await Promise.all([
      prisma.newsletter.findUnique({
        where: { id: id.data },
        select: { subject: true, html: true },
      }),
      prisma.user.findUnique({
        where: { id: auth.user.userId },
        select: { email: true },
      }),
    ]);
    if (!newsletter || !user) return notFound('Newsletter not found');

    const sent = await sendMail(
      newsletterMail({
        to: user.email,
        subject: `[Test] ${newsletter.subject}`,
        html: newsletter.html,
        base: appUrl(req),
        unsubscribeLink: unsubscribeUrl(req, TEST_TOKEN),
        oneClickLink: oneClickUnsubscribeUrl(req, TEST_TOKEN),
      })
    );
    if (!sent) return refused('send_failed', 'The test email was not sent.');

    logNewsletterEvent('test_sent', {
      newsletterId: id.data,
      userId: auth.user.userId,
    });
    return NextResponse.json({ to: user.email });
  } catch (error) {
    return serverError('Send newsletter test', error);
  }
}
