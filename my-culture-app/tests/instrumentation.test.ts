import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestError } from '@/instrumentation';

afterEach(() => vi.restoreAllMocks());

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
