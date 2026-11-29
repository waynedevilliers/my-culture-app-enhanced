// When the counter store fails (for example the database is briefly
// unreachable), requests are allowed and the error is logged, so nobody is
// locked out of the login by an outage.

import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/prisma', () => ({ prisma: {} }));
vi.mock('rate-limiter-flexible', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('rate-limiter-flexible')>();
  class FailingLimiter {
    consume() {
      return Promise.reject(new Error('connection refused'));
    }
    reward() {
      return Promise.reject(new Error('connection refused'));
    }
    delete() {
      return Promise.reject(new Error('connection refused'));
    }
  }
  return { ...original, RateLimiterPrisma: FailingLimiter };
});

import { hitLimit, refundLimit, resetLimit } from '@/lib/rate-limit';

describe('rate limit store failure', () => {
  it('allows the request and logs the error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await hitLimit('loginAccount', 'k')).toBeNull();
    await expect(refundLimit('loginAccount', 'k')).resolves.toBeUndefined();
    await expect(resetLimit('loginAccount', 'k')).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith(
      'Rate limit store failed (loginAccount):',
      'connection refused'
    );
  });
});
