// Browser only: turns a failed axios request to /api into a translated
// message for a toast. The API's own `message` is English and meant for
// developers, so it is never shown as it is.
//
// Order: a screen's own text for a refusal code (`error` in the answer,
// see `refused` in route-errors), invalid input, the screen's own text for
// an HTTP status, then the general cases (offline, logged out, no
// permission, too many attempts), then the screen's fallback text. Server
// errors add their reference ("Fehler-Nr."), which is the key to the
// matching log line.

type Translate = (key: string, options?: Record<string, unknown>) => string;

interface ApiErrorLike {
  response?: {
    status?: number;
    data?: { error?: unknown; errors?: unknown; reference?: unknown };
  };
}

/** Texts for one screen, by refusal code or HTTP status. */
export type SpecificErrors = Record<string | number, string>;

export function apiErrorMessage(
  t: Translate,
  error: unknown,
  fallbackKey: string,
  specific: SpecificErrors = {}
): string {
  const response = (error as ApiErrorLike | null)?.response;
  if (!response) return t('errors.network');

  const { status = 0, data } = response;
  const code = typeof data?.error === 'string' ? data.error : undefined;
  if (code && specific[code]) return t(specific[code]);
  // Invalid fields (Zod) before a screen's own 400 text, which is meant for
  // the other refusals (for example an expired link).
  if (status === 400 && Array.isArray(data?.errors)) {
    return t('errors.invalid');
  }
  if (specific[status]) return t(specific[status]);

  if (status === 401) return t('errors.session');
  if (status === 403) return t('errors.forbidden');
  if (status === 429) return t('errors.tooMany');

  const text = t(fallbackKey);
  const reference = data?.reference;
  return status >= 500 && typeof reference === 'string'
    ? `${text} ${t('errors.reference', { reference })}`
    : text;
}
