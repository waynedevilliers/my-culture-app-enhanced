// Zod schema for the login route.

import { z } from 'zod';

export const LoginSchema = z.object({
  // Emails are stored lowercase, so "Admin@…" must find "admin@…".
  email: z
    .string()
    .trim()
    .max(255)
    .toLowerCase()
    .pipe(z.email('Invalid email address')),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    // Hashing a huge password costs server time; no real one is this long.
    .max(200, 'Password is too long'),
});
