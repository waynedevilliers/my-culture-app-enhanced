'use client';

import ErrorNotice from '@/views/ErrorNotice.jsx';

// Shown when a page fails while rendering, on the server or in the
// browser. "Erneut versuchen" renders the page again. The digest is shown
// so a report from a visitor can be matched with the server log
// (src/instrumentation.ts).
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorNotice kind="error" onRetry={reset} code={error.digest} />;
}
