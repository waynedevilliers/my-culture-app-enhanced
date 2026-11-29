'use client';

import { useTranslation } from 'react-i18next';
import { Link } from '@/lib/router';

// Shown instead of the site while COMING_SOON=true (see src/proxy.ts).
// Logo, a short note, the contact address and the legal pages only.
const ComingSoon = () => {
  const { t } = useTranslation();

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-4 py-12 text-center text-gray-800">
      <img src="/logo/grow.png" alt="grow" className="h-16 sm:h-20 w-auto" />
      <h1 className="text-3xl sm:text-4xl font-bold text-primary">
        {t('comingSoon.title')}
      </h1>
      <p className="max-w-md text-lg">{t('comingSoon.text')}</p>
      <p>
        {t('comingSoon.contact')}{' '}
        <a
          href="mailto:info@culture-academy.org"
          className="text-primary underline hover:no-underline"
        >
          info@culture-academy.org
        </a>
      </p>
      <nav className="flex gap-4 text-sm font-bold">
        <Link to="/impressum" className="hover:text-primary">
          {t('footer.imprint')}
        </Link>
        <Link to="/datenschutz" className="hover:text-primary">
          {t('footer.privacy')}
        </Link>
      </nav>
    </main>
  );
};

export default ComingSoon;
