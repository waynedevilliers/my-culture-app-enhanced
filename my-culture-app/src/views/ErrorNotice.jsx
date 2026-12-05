'use client';

import { useTranslation } from 'react-i18next';
import { Link } from '@/lib/router';

// The 404 page and the error page (src/app/not-found.tsx, error.tsx).
// Same layout as the coming-soon page: logo, a short note, the way back
// and the contact address.
//
/**
 * @param {object} props
 * @param {'notFound' | 'error'} props.kind
 * @param {() => void} [props.onRetry] shown as "Erneut versuchen"
 * @param {string} [props.code] the error's digest, also in the server log
 */
const ErrorNotice = ({ kind, onRetry, code }) => {
  const { t } = useTranslation();
  const isError = kind === 'error';

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-4 py-12 text-center text-gray-800">
      <img src="/logo/grow.png" alt="grow" className="h-16 sm:h-20 w-auto" />
      <h1 className="text-3xl sm:text-4xl font-bold text-primary">
        {t(isError ? 'errorPage.errorTitle' : 'errorPage.notFoundTitle')}
      </h1>
      <p className="max-w-md text-lg">
        {t(isError ? 'errorPage.errorText' : 'errorPage.notFoundText')}
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        {onRetry && (
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            {t('errorPage.retry')}
          </button>
        )}
        <Link
          to="/"
          className={
            onRetry ? 'btn btn-outline btn-primary' : 'btn btn-primary'
          }
        >
          {t('errorPage.home')}
        </Link>
      </div>
      <p>
        {t('errorPage.contact')}{' '}
        <a
          href="mailto:info@culture-academy.org"
          className="text-primary underline hover:no-underline"
        >
          info@culture-academy.org
        </a>
      </p>
      {code && (
        <p className="text-sm text-gray-600">{t('errorPage.code', { code })}</p>
      )}
    </main>
  );
};

export default ErrorNotice;
