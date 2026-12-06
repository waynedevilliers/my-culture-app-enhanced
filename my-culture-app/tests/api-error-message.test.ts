import { describe, expect, it } from 'vitest';
import { apiErrorMessage } from '@/lib/api-error-message';

// Shows the key and its options, so the tests see which text was chosen.
const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key;

const failed = (status: number, data: Record<string, unknown> = {}) => ({
  response: { status, data },
});

describe('apiErrorMessage', () => {
  it('reports a missing connection when there is no answer', () => {
    expect(apiErrorMessage(t, new Error('Network Error'), 'x.fallback')).toBe(
      'errors.network'
    );
  });

  it('never shows the English message of the API', () => {
    const error = failed(500, { message: 'An unexpected error occurred' });
    expect(apiErrorMessage(t, error, 'x.fallback')).toBe('x.fallback');
  });

  it('adds the reference of a server error', () => {
    const error = failed(500, { reference: '4f2a9c1b' });
    expect(apiErrorMessage(t, error, 'x.fallback')).toBe(
      'x.fallback errors.reference {"reference":"4f2a9c1b"}'
    );
  });

  it.each([
    [401, 'errors.session'],
    [403, 'errors.forbidden'],
    [429, 'errors.tooMany'],
  ])('has a general text for %i', (status, key) => {
    expect(apiErrorMessage(t, failed(status), 'x.fallback')).toBe(key);
  });

  it('reports invalid input when the API names invalid fields', () => {
    const error = failed(400, { errors: [{ field: 'email', message: 'x' }] });
    expect(
      apiErrorMessage(t, error, 'x.fallback', { 400: 'x.expiredLink' })
    ).toBe('errors.invalid');
  });

  it("uses the screen's text for a status", () => {
    expect(
      apiErrorMessage(t, failed(400), 'x.fallback', { 400: 'x.expiredLink' })
    ).toBe('x.expiredLink');
    expect(
      apiErrorMessage(t, failed(409), 'x.fallback', { 409: 'x.emailInUse' })
    ).toBe('x.emailInUse');
  });

  it("uses the screen's text for a refusal code before the status", () => {
    const error = failed(409, { error: 'already_decided' });
    expect(
      apiErrorMessage(t, error, 'x.fallback', {
        409: 'x.conflict',
        already_decided: 'x.alreadyDecided',
      })
    ).toBe('x.alreadyDecided');
  });

  it('falls back for refusal codes the screen does not know', () => {
    const error = failed(409, { error: 'Conflict' });
    expect(apiErrorMessage(t, error, 'x.fallback')).toBe('x.fallback');
  });
});
