// Rate limits for the public endpoints that can be abused: login (password
// guessing), Join us and newsletter sign-up (spam) and set password (token
// guessing).
//
// Counters live in PostgreSQL (table RateLimiterFlexible), so they hold
// across serverless instances on Vercel and work the same when self-hosted.
// If the counter store fails, requests are allowed and the error is logged:
// a database hiccup must not lock everyone out of the login.

import { NextResponse } from 'next/server';
import { RateLimiterPrisma, RateLimiterRes } from 'rate-limiter-flexible';
import { errorResponse } from './api';
import { prisma } from './prisma';

const MINUTE = 60;

/** Attempts allowed per window, in seconds. */
export const LIMITS = {
  // Failed logins for one email from one address.
  loginAccount: { points: 5, duration: 15 * MINUTE },
  // Failed logins from one address, across all emails.
  loginAddress: { points: 30, duration: 15 * MINUTE },
  // Failed logins for one email, across all addresses. The address can be
  // faked behind a badly set-up proxy; this limit holds anyway.
  loginEmail: { points: 20, duration: 15 * MINUTE },
  // Join us applications from one address.
  apply: { points: 10, duration: 60 * MINUTE },
  // Set-password attempts from one address.
  setPassword: { points: 10, duration: 15 * MINUTE },
  // Password changes by one logged-in user.
  passwordChange: { points: 5, duration: 15 * MINUTE },
  // Newsletter sign-ups from one address.
  newsletter: { points: 10, duration: 60 * MINUTE },
} as const;

type LimitName = keyof typeof LIMITS;

const limiters = new Map<LimitName, RateLimiterPrisma>();

// Created on first use, so importing this module never touches the database.
function limiter(name: LimitName) {
  let instance = limiters.get(name);
  if (!instance) {
    instance = new RateLimiterPrisma({
      storeClient: prisma,
      keyPrefix: name,
      ...LIMITS[name],
    });
    limiters.set(name, instance);
  }
  return instance;
}

/**
 * The caller's address. Vercel and the usual reverse proxies (nginx, Caddy)
 * set X-Forwarded-For; the first entry is the client. When self-hosting,
 * the proxy must overwrite this header rather than append to a client value.
 */
export function clientAddress(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  return first || req.headers.get('x-real-ip')?.trim() || 'unknown';
}

function logStoreError(name: LimitName, error: unknown) {
  console.error(
    `Rate limit store failed (${name}):`,
    error instanceof Error ? error.message : String(error)
  );
}

/**
 * Count one attempt. Returns the seconds to wait when the limit is
 * exceeded, or null when the attempt is allowed.
 */
export async function hitLimit(
  name: LimitName,
  key: string
): Promise<number | null> {
  try {
    await limiter(name).consume(key);
    return null;
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      return Math.max(1, Math.ceil(error.msBeforeNext / 1000));
    }
    logStoreError(name, error);
    return null;
  }
}

/** Give back one counted attempt, for example after a successful login. */
export async function refundLimit(name: LimitName, key: string) {
  try {
    await limiter(name).reward(key, 1);
  } catch (error) {
    logStoreError(name, error);
  }
}

/** Forget the counter, for example after a successful login. */
export async function resetLimit(name: LimitName, key: string) {
  try {
    await limiter(name).delete(key);
  } catch (error) {
    logStoreError(name, error);
  }
}

/** 429 answer with Retry-After. The same text for every limit. */
export function tooManyRequests(retryAfterSeconds: number) {
  return NextResponse.json(
    errorResponse(
      'Too many requests',
      'Too many attempts. Please wait a few minutes and try again.'
    ),
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfterSeconds) },
    }
  );
}
