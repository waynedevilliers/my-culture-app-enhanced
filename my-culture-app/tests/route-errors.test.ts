import { afterEach, describe, expect, it, vi } from 'vitest';
import { logServerError, serverError } from '@/lib/route-errors';

afterEach(() => vi.restoreAllMocks());

const logged = (spy: ReturnType<typeof vi.spyOn>) =>
  JSON.parse(spy.mock.calls[0][0] as string);

describe('logServerError', () => {
  it('logs one JSON line with context, message, stack and reference', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const reference = logServerError('Create certificate', new Error('boom'));

    expect(reference).toMatch(/^[0-9a-f]{8}$/);
    expect(spy).toHaveBeenCalledTimes(1);
    const line = logged(spy);
    expect(line).toMatchObject({
      level: 'error',
      context: 'Create certificate',
      reference,
      message: 'boom',
    });
    expect(line.stack).toContain('boom');
  });

  it('logs values that are not errors as text', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logServerError('Upload', 'disk full');
    expect(logged(spy)).toMatchObject({ message: 'disk full' });
  });
});

describe('serverError', () => {
  it('answers 500 with the reference and without details', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = serverError('List users', new Error('connection refused'));

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toMatchObject({
      success: false,
      error: 'Server error',
      message: 'An unexpected error occurred',
      reference: logged(spy).reference,
    });
    expect(JSON.stringify(body)).not.toContain('connection refused');
  });
});
