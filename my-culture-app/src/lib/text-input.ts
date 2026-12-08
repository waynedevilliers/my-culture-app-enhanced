// PostgreSQL cannot store the NUL character (U+0000) in text, so a value
// containing it made the query fail with a 500. It never carries meaning in
// a form field, so it is removed from all text input before validation.

const NUL = /\u0000/g;

/** One text value without NUL characters. */
export function withoutNul(value: string): string {
  return value.replace(NUL, '');
}

/** A parsed JSON body with NUL characters removed from every string. */
export function withoutNulDeep(value: unknown): unknown {
  if (typeof value === 'string') return withoutNul(value);
  if (Array.isArray(value)) return value.map(withoutNulDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, withoutNulDeep(entry)])
    );
  }
  return value;
}

/** The `search` query parameter: without NUL, trimmed, at most 100 characters. */
export function searchParam(query: URLSearchParams): string {
  return withoutNul(query.get('search') ?? '')
    .trim()
    .slice(0, 100);
}
