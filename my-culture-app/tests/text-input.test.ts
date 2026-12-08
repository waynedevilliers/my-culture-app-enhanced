// NUL characters cannot be stored in PostgreSQL text and used to cause a
// 500; they are removed from all text input.

import { describe, expect, it } from 'vitest';
import { searchParam, withoutNul, withoutNulDeep } from '@/lib/text-input';
import { readJson } from '@/lib/route-errors';

describe('withoutNul', () => {
  it('removes every NUL character and keeps the rest', () => {
    expect(withoutNul('Ada\u0000 Lovelace\u0000')).toBe('Ada Lovelace');
  });

  it('cleans nested objects and arrays, and leaves other values alone', () => {
    expect(
      withoutNulDeep({
        name: 'Theater\u0000',
        tags: ['a\u0000b', 3, null],
        nested: { ok: true, text: '\u0000x' },
      })
    ).toEqual({
      name: 'Theater',
      tags: ['ab', 3, null],
      nested: { ok: true, text: 'x' },
    });
  });

  it('cleans the search parameter, trims it and caps it at 100 characters', () => {
    expect(searchParam(new URLSearchParams('search=%00Ada%00%20'))).toBe('Ada');
    expect(
      searchParam(new URLSearchParams(`search=${'x'.repeat(150)}`))
    ).toHaveLength(100);
    expect(searchParam(new URLSearchParams())).toBe('');
  });
});

describe('readJson', () => {
  it('returns the body without NUL characters', async () => {
    const req = new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ firstName: 'Ada\u0000' }),
    });
    expect(await readJson(req)).toEqual({ firstName: 'Ada' });
  });
});
