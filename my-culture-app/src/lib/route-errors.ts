// Consistent error responses for route handlers. Internal details are logged,
// never returned.

import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { errorResponse } from './api';
import { withoutNulDeep } from './text-input';

export function validationError(error: z.ZodError) {
  const issue = error.issues[0];
  // `errors` names every invalid field, so a form can mark each one and show
  // its own (translated) text; `message` stays for existing callers.
  const errors = error.issues.map((item) => ({
    field: item.path.map(String).join('.'),
    message: item.message,
  }));
  return NextResponse.json(
    {
      ...errorResponse('Validation failed', issue?.message ?? 'Invalid input'),
      errors,
    },
    { status: 400 }
  );
}

export function badRequest(message: string) {
  return NextResponse.json(errorResponse('Bad request', message), {
    status: 400,
  });
}

export function payloadTooLarge(message: string) {
  return NextResponse.json(errorResponse('Payload too large', message), {
    status: 413,
  });
}

export function forbidden(message = 'Insufficient permissions') {
  return NextResponse.json(errorResponse('Forbidden', message), {
    status: 403,
  });
}

export function notFound(message = 'Not found') {
  return NextResponse.json(errorResponse('Not found', message), {
    status: 404,
  });
}

export function conflict(message: string) {
  return NextResponse.json(errorResponse('Conflict', message), {
    status: 409,
  });
}

/** 410: a feature that is switched off (for example the newsletter). */
export function gone(message: string) {
  return NextResponse.json(errorResponse('Gone', message), { status: 410 });
}

/**
 * 409 with a fixed code in `error`, for refusals the dashboard explains in
 * its own words (for example `newsletter_off` or `no_smtp`).
 */
export function refused(code: string, message: string) {
  return NextResponse.json(errorResponse(code, message), { status: 409 });
}

/**
 * Log an unexpected error as one JSON line and return a short reference.
 * The reference is also sent to the browser, so a message like
 * "Fehler-Nr. 4f2a9c1b" from a user leads to this log line. The stack
 * shows where it happened; no request data (names, emails, tokens) is
 * logged.
 */
export function logServerError(context: string, error: unknown): string {
  const reference = randomBytes(4).toString('hex');
  console.error(
    JSON.stringify({
      level: 'error',
      context,
      reference,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
  );
  return reference;
}

export function serverError(context: string, error: unknown) {
  const reference = logServerError(context, error);
  return NextResponse.json(
    {
      ...errorResponse('Server error', 'An unexpected error occurred'),
      reference,
    },
    { status: 500 }
  );
}

/**
 * Prisma error codes: P2002 unique constraint, P2025 record not found.
 * Checked by name and code rather than instanceof, so it does not depend on
 * the generated client being loaded.
 */
export function isPrismaError(error: unknown, code: 'P2002' | 'P2025') {
  return (
    error instanceof Error &&
    error.name === 'PrismaClientKnownRequestError' &&
    (error as Error & { code?: unknown }).code === code
  );
}

/** Read a JSON body; null when it is missing or not JSON. */
export async function readJson(req: Request): Promise<unknown | null> {
  try {
    return withoutNulDeep(await req.json());
  } catch {
    return null;
  }
}
