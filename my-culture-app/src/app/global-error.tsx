'use client';

import './globals.css';

// Last resort, when even the root layout fails (then translations and the
// normal error page are not available). Plain text in German and English.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="de">
      <body>
        <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-4 py-12 text-center text-gray-800">
          <img
            src="/logo/grow.png"
            alt="grow"
            className="h-16 sm:h-20 w-auto"
          />
          <h1 className="text-3xl sm:text-4xl font-bold text-primary">
            Etwas ist schiefgelaufen
          </h1>
          <p className="max-w-md text-lg">
            Die Seite konnte nicht angezeigt werden. Bitte versuchen Sie es
            erneut.
          </p>
          <p lang="en" className="max-w-md">
            Something went wrong. Please try again.
          </p>
          <button type="button" className="btn btn-primary" onClick={reset}>
            Erneut versuchen / Try again
          </button>
          <p>
            <a
              href="mailto:info@culture-academy.org"
              className="text-primary underline hover:no-underline"
            >
              info@culture-academy.org
            </a>
          </p>
          {error.digest && (
            <p className="text-sm text-gray-600">
              Fehlercode / Error code: {error.digest}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
