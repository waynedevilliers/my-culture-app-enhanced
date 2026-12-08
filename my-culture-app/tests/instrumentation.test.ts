import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestError, register } from '@/instrumentation';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('onRequestError', () => {
  it('logs the route pattern and digest, never the real address', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = Object.assign(new Error('render failed'), {
      digest: '1234567',
    });

    await onRequestError(
      error,
      {
        path: '/certificates/secret-private-code',
        method: 'GET',
        headers: {},
      },
      {
        routerKind: 'App Router',
        routePath: '/certificates/[code]',
        routeType: 'render',
        renderSource: 'react-server-components',
        revalidateReason: undefined,
      }
    );

    const output = spy.mock.calls[0][0] as string;
    expect(JSON.parse(output)).toMatchObject({
      level: 'error',
      method: 'GET',
      route: '/certificates/[code]',
      routeType: 'render',
      digest: '1234567',
      message: 'render failed',
    });
    expect(output).not.toContain('secret-private-code');
  });
});

describe('register', () => {
  it('warns at startup when a self-hosted production server has no APP_URL', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('APP_URL', '');
    register();
    expect(JSON.parse(spy.mock.calls[0][0] as string)).toMatchObject({
      level: 'warn',
      context: 'Startup',
    });
  });

  it.each([
    ['APP_URL is set', { APP_URL: 'https://grow.example' }],
    ['on Vercel', { VERCEL: '1' }],
    ['in development', { NODE_ENV: 'development' }],
  ])('stays quiet %s', (_name, env) => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('APP_URL', '');
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    register();
    expect(spy).not.toHaveBeenCalled();
  });
});
