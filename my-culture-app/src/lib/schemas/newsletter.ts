// Zod schemas for the newsletter and subscriber routes.

import { z } from 'zod';

const MAX_BLOCKS = 2000;
const MAX_HTML = 500_000;

export const NewsletterSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(1, 'Subject is required')
    .max(255, 'The subject can have at most 255 characters'),
  // Editor blocks, stored as they are so the newsletter can be edited again.
  content: z
    .array(z.record(z.string(), z.unknown()))
    .max(MAX_BLOCKS, 'The newsletter is too long'),
  html: z
    .string()
    .max(MAX_HTML, 'The newsletter is too long')
    .refine((html) => html.trim().length > 0, 'Content is required'),
});

export const SubscribeSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(255)
    .pipe(z.email('Please enter a valid email address')),
  language: z.enum(['de', 'en']).catch('de'),
  // Honeypot: hidden from people, filled in by bots.
  website: z.string().max(500).optional(),
});

export const SubscriberTokenSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{32}$/, 'This link is not valid'),
});

// The same id check as everywhere else (largest PostgreSQL integer).
export { IdSchema } from './organization';

export const NewsletterSettingsSchema = z.object({
  enabled: z.boolean({ error: 'enabled must be true or false' }),
});
