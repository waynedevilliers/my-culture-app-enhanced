'use client';

import { FaFacebook, FaInstagram, FaEnvelope, FaPhone } from 'react-icons/fa6';
import { Link } from '@/lib/router';
import { useTranslation } from 'react-i18next';
import NewsletterSignup from '../components/newsletter/NewsletterSignup.jsx';

const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="w-full text-gray-800">
      <div className="border-t-4 border-primary px-4">
        <div className="max-w-screen-xl mx-auto md:px-12 lg:px-16 py-8">
          <div className="flex flex-col md:flex-row justify-between gap-8 text-center md:text-left">
            <div className="flex-1">
              {/* h2: each page has its own h1; the footer is a section. */}
              <h2 className="text-4xl font-bold text-primary">
                {t('footer.stayConnected')}
              </h2>
              <p className="text-lg font-medium mt-2">
                {t('footer.connectDescription')}
              </p>
              <div className="w-1/2 border-b-4 border-primary pt-4 hidden md:block"></div>
              <NewsletterSignup />
            </div>

            <div className="flex-1 space-y-4 md:text-right">
              <div className="flex justify-center md:justify-end items-center gap-2 text-2xl font-bold text-primary">
                <FaEnvelope />
                <p>{t('footer.email')}</p>
              </div>
              <a
                href="mailto:info@culture-academy.org"
                className="text-lg hover:text-primary block font-semibold relative after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']"
              >
                info@culture-academy.org
              </a>

              <div className="flex justify-center md:justify-end items-center gap-2 mt-4 text-2xl font-bold text-primary">
                <FaPhone />
                <p>{t('footer.phone')}</p>
              </div>
              <p className="hover:text-primary font-semibold">
                +49 172 3560531
              </p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-center gap-8 mt-8 text-center md:text-left">
            <div>
              <p className="text-lg font-bold text-primary">
                {t('footer.socialMedia')}
              </p>
              {/* Icons are 24px; an invisible ::after makes each tap area 44px. */}
              <div className="flex justify-center md:justify-start gap-4 mt-2 text-2xl">
                <a
                  href="https://facebook.com"
                  aria-label="Facebook"
                  className="hover:text-primary relative after:absolute after:-inset-2.5 after:content-['']"
                >
                  <FaFacebook />
                </a>
                <a
                  href="https://instagram.com"
                  aria-label="Instagram"
                  className="hover:text-primary relative after:absolute after:-inset-2.5 after:content-['']"
                >
                  <FaInstagram />
                </a>
              </div>
            </div>

            <div className="w-32 h-32">
              <img src="/logo/grow.png" alt="grow" className="object-contain" />
            </div>
          </div>
        </div>

        <div className="w-full border-t-2 border-primary">
          <div className="max-w-screen-xl mx-auto px-4 md:px-12 lg:px-16 py-4 flex flex-col md:flex-row justify-between items-center text-sm text-center md:text-left">
            <div className="font-medium">
              &copy; {new Date().getFullYear()}{' '}
              <span className="text-primary underline">Culture Academy</span>.{' '}
              {t('footer.copyright')}
            </div>

            <nav className="flex justify-center md:justify-start gap-4 mt-4 md:mt-0">
              <Link
                to="/impressum"
                className="hover:text-primary font-bold relative after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']"
              >
                {t('footer.imprint')}
              </Link>
              <Link
                to="/datenschutz"
                className="hover:text-primary font-bold relative after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']"
              >
                {t('footer.privacy')}
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
