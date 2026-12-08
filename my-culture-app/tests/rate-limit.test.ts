// Rate limits on login, Join us and set password. The Postgres-backed
// limiter is swapped for the library's in-memory one, so the real counting
// logic runs without a database.

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique } } }));
vi.mock('rate-limiter-flexible', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('rate-limiter-flexible')>();
  return { ...original, RateLimiterPrisma: original.RateLimiterMemory };
});

import { POST as loginRoute } from '@/app/api/auth/login/route';
import { POST as applyRoute } from '@/app/api/organizations/apply/route';
import { POST as setPasswordRoute } from '@/app/api/auth/set-password/route';
import { hashPassword } from '@/lib/auth';
import { LIMITS, clientAddress } from '@/lib/rate-limit';
import { PUT as updateOwn } from '@/app/api/users/update/route';
import { asUser, jsonRequest } from './helpers/requests';

const PASSWORD = 'Correct-Horse-1';
let passwordHash: string;
let addressCounter = 0;
// Every test uses its own address, so counters never leak between tests.
const nextAddress = () => `203.0.113.${++addressCounter}`;

const loginRequest = (
  address: string,
  password: string,
  email = 'a@example.com'
) =>
  new Request('http://localhost/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': address },
    body: JSON.stringify({ email, password }),
  });

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(() => {
  findUnique.mockReset();
  findUnique.mockResolvedValue({
    id: 1,
    email: 'a@example.com',
    password: passwordHash,
    role: 'ADMIN',
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('clientAddress', () => {
  it('takes the first X-Forwarded-For entry', () => {
    const req = new Request('http://localhost', {
      headers: { 'X-Forwarded-For': '198.51.100.7, 10.0.0.1' },
    });
    expect(clientAddress(req)).toBe('198.51.100.7');
  });

  it('falls back to X-Real-IP, then to a fixed key', () => {
    expect(
      clientAddress(
        new Request('http://localhost', {
          headers: { 'X-Real-IP': '198.51.100.8' },
        })
      )
    ).toBe('198.51.100.8');
    expect(clientAddress(new Request('http://localhost'))).toBe('unknown');
  });
});

describe('login', () => {
  const { points } = LIMITS.loginAccount;

  it(`blocks an account after ${points} wrong passwords, with Retry-After`, async () => {
    const address = nextAddress();
    for (let i = 0; i < points; i++) {
      expect(
        (await loginRoute(loginRequest(address, 'wrong-password'))).status
      ).toBe(401);
    }
    const blocked = await loginRoute(loginRequest(address, PASSWORD));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
  });

  it('does not count successful logins and clears earlier failures', async () => {
    const address = nextAddress();
    for (let i = 0; i < points - 1; i++) {
      await loginRoute(loginRequest(address, 'wrong-password'));
    }
    expect((await loginRoute(loginRequest(address, PASSWORD))).status).toBe(
      200
    );
    // The counter starts again, so the next wrong passwords are answered normally.
    for (let i = 0; i < points - 1; i++) {
      expect(
        (await loginRoute(loginRequest(address, 'wrong-password'))).status
      ).toBe(401);
    }
    for (let i = 0; i < 3; i++) {
      expect((await loginRoute(loginRequest(address, PASSWORD))).status).toBe(
        200
      );
    }
  });

  it('keeps other addresses and other accounts working', async () => {
    const address = nextAddress();
    for (let i = 0; i < points; i++) {
      await loginRoute(loginRequest(address, 'wrong-password'));
    }
    expect(
      (await loginRoute(loginRequest(nextAddress(), PASSWORD))).status
    ).toBe(200);
    expect(
      (
        await loginRoute(
          loginRequest(address, 'wrong-password', 'b@example.com')
        )
      ).status
    ).toBe(401);
  });

  // 31 real password checks (bcrypt) take longer than the default 5 s on
  // slower CI runners.
  it(
    'blocks an address that tries many accounts',
    { timeout: 30_000 },
    async () => {
      const address = nextAddress();
      for (let i = 0; i < LIMITS.loginAddress.points; i++) {
        await loginRoute(
          loginRequest(address, 'wrong-password', `user${i}@example.com`)
        );
      }
      expect((await loginRoute(loginRequest(address, PASSWORD))).status).toBe(
        429
      );
    }
  );
});

describe('login with a faked address per attempt', () => {
  // Behind a proxy that passes on the client's X-Forwarded-For, every
  // attempt can claim a new address. The per-email limit still holds.
  it(
    `blocks an email after ${LIMITS.loginEmail.points} wrong passwords from any addresses`,
    { timeout: 30_000 },
    async () => {
      const email = 'sprayed@example.com';
      for (let i = 0; i < LIMITS.loginEmail.points; i++) {
        expect(
          (
            await loginRoute(
              loginRequest(nextAddress(), 'wrong-password', email)
            )
          ).status
        ).toBe(401);
      }
      const blocked = await loginRoute(
        loginRequest(nextAddress(), PASSWORD, email)
      );
      expect(blocked.status).toBe(429);
    }
  );
});

describe('Join us and set password', () => {
  it(`refuses Join us applications after ${LIMITS.apply.points} per hour`, async () => {
    const address = nextAddress();
    const apply = () =>
      applyRoute(
        new Request('http://localhost/api/organizations/apply', {
          method: 'POST',
          headers: { 'X-Forwarded-For': address },
          body: new FormData(),
        })
      );
    for (let i = 0; i < LIMITS.apply.points; i++) {
      expect((await apply()).status).toBe(400);
    }
    expect((await apply()).status).toBe(429);
  });

  it(`refuses set-password attempts after ${LIMITS.setPassword.points}`, async () => {
    const address = nextAddress();
    const attempt = () =>
      setPasswordRoute(
        new Request('http://localhost/api/auth/set-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': address,
          },
          body: JSON.stringify({ token: 'x', password: 'short' }),
        })
      );
    for (let i = 0; i < LIMITS.setPassword.points; i++) {
      expect((await attempt()).status).toBe(400);
    }
    expect((await attempt()).status).toBe(429);
  });
});

describe('counting before checking', () => {
  it('lets no parallel burst of wrong passwords past the limit', async () => {
    const address = nextAddress();
    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        loginRoute(loginRequest(address, 'wrong-password'))
      )
    );
    const statuses = results.map((res) => res.status);
    expect(statuses.filter((status) => status === 401)).toHaveLength(
      LIMITS.loginAccount.points
    );
    expect(statuses.filter((status) => status === 429)).toHaveLength(
      12 - LIMITS.loginAccount.points
    );
  });
});

describe('password change', () => {
  it(`refuses after ${LIMITS.passwordChange.points} attempts per user`, async () => {
    findUnique.mockResolvedValue({ password: passwordHash });
    const attempt = () =>
      updateOwn(
        jsonRequest(
          '/api/users/update',
          'PUT',
          { password: 'not-the-password', newPassword: 'New-Password-123' },
          asUser('ADMIN', 777)
        )
      );
    for (let i = 0; i < LIMITS.passwordChange.points; i++) {
      expect((await attempt()).status).toBe(400);
    }
    expect((await attempt()).status).toBe(429);
  });
});
