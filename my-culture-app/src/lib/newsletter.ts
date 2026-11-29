// Newsletter: subscriber tokens and links, the confirmation email (double
// opt-in) and the HTML allowed in newsletters.

import { randomBytes } from 'crypto';
import sanitizeHtml from 'sanitize-html';
import { appUrl } from './app-url';
import type { Mail } from './email';
import { escapeHtml } from './escape-html';

/** Days a confirmation link stays valid; unconfirmed sign-ups are then deleted. */
const NEWSLETTER_CONFIRM_DAYS = 7;

/** Minimum minutes between two confirmation emails to the same address. */
const CONFIRMATION_RESEND_MINUTES = 10;

/** Answer of sign-up and confirm while the newsletter is switched off. */
export const NEWSLETTER_OFF = 'The newsletter is not available at the moment.';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Start of the window in which a confirmation link is still valid. */
export const confirmationValidSince = (now = new Date()) =>
  new Date(now.getTime() - NEWSLETTER_CONFIRM_DAYS * DAY_MS);

/** A confirmation email was sent too recently to send another. */
export const confirmationRecentlySent = (sentAt: Date, now = new Date()) =>
  now.getTime() - sentAt.getTime() < CONFIRMATION_RESEND_MINUTES * 60 * 1000;

export const newSubscriberToken = () => randomBytes(24).toString('base64url');

export const confirmUrl = (req: Request, token: string) =>
  `${appUrl(req)}/newsletter/confirm/${token}`;

/** Structured log line without email addresses or tokens. */
export function logNewsletterEvent(
  event: string,
  details: Record<string, string | number | boolean | null> = {}
) {
  console.info(JSON.stringify({ event: `newsletter.${event}`, ...details }));
}

const wrap = (body: string) =>
  `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;line-height:1.5">${body}<p style="color:#666;font-size:12px">grow</p></div>`;

/** The double opt-in email, in the language of the page it was sent from. */
export function confirmationMail({
  to,
  language,
  link,
}: {
  to: string;
  language: 'de' | 'en';
  link: string;
}): Mail {
  const safeLink = escapeHtml(link);
  const days = NEWSLETTER_CONFIRM_DAYS;

  if (language === 'en') {
    return {
      to,
      subject: 'Please confirm your newsletter subscription',
      text:
        'Hello,\n\n' +
        'someone, hopefully you, signed up for the grow newsletter with this address. ' +
        `Please confirm it here (the link is valid for ${days} days):\n${link}\n\n` +
        'If it was not you, ignore this email: you will not be subscribed.',
      html: wrap(
        '<p>Hello,</p>' +
          '<p>someone, hopefully you, signed up for the grow newsletter with this address. ' +
          `Please confirm it here (the link is valid for ${days} days):</p>` +
          `<p><a href="${safeLink}">${safeLink}</a></p>` +
          '<p>If it was not you, ignore this email: you will not be subscribed.</p>'
      ),
    };
  }

  return {
    to,
    subject: 'Bitte bestätigen Sie Ihre Newsletter-Anmeldung',
    text:
      'Hallo,\n\n' +
      'mit dieser Adresse wurde der grow-Newsletter abonniert, hoffentlich von Ihnen. ' +
      `Bitte bestätigen Sie die Anmeldung hier (der Link ist ${days} Tage gültig):\n${link}\n\n` +
      'Waren Sie das nicht, ignorieren Sie diese E-Mail: Sie werden nicht angemeldet.',
    html: wrap(
      '<p>Hallo,</p>' +
        '<p>mit dieser Adresse wurde der grow-Newsletter abonniert, hoffentlich von Ihnen. ' +
        `Bitte bestätigen Sie die Anmeldung hier (der Link ist ${days} Tage gültig):</p>` +
        `<p><a href="${safeLink}">${safeLink}</a></p>` +
        '<p>Waren Sie das nicht, ignorieren Sie diese E-Mail: Sie werden nicht angemeldet.</p>'
    ),
  };
}

// What the editor produces: text formatting, headings, lists, tables, links
// and images. No scripts, forms, iframes, event handlers or data: URLs.
const NEWSLETTER_HTML: sanitizeHtml.IOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img'],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'height'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan'],
    '*': ['style'],
  },
  allowedStyles: {
    '*': {
      color: [/^#[0-9a-f]{3,8}$/i, /^rgb\([\d\s,.%]+\)$/i, /^[a-z]+$/i],
      'background-color': [
        /^#[0-9a-f]{3,8}$/i,
        /^rgb\([\d\s,.%]+\)$/i,
        /^[a-z]+$/i,
      ],
      'text-align': [/^(left|right|center|justify)$/],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  transformTags: {
    // Links in emails open in a new tab and pass no referrer.
    a: sanitizeHtml.simpleTransform('a', {
      target: '_blank',
      rel: 'noopener noreferrer',
    }),
  },
};

/** Remove everything from editor HTML that does not belong in an email. */
export const sanitizeNewsletterHtml = (html: string) =>
  sanitizeHtml(html, NEWSLETTER_HTML);
