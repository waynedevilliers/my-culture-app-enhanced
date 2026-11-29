'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Link } from '@/lib/router';

const API = process.env.NEXT_PUBLIC_BACKEND ?? '';

// Newsletter sign-up in the footer. Double opt-in: the server emails a
// confirmation link; the address gets newsletters only after confirming.
// Shown only while a super admin has the newsletter switched on.
const NewsletterSignup = () => {
  const { t, i18n } = useTranslation();
  const [enabled, setEnabled] = useState(false);
  const [email, setEmail] = useState('');
  // Honeypot: hidden from people; bots that fill it in are ignored.
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${API}/api/newsletter/status`)
      .then(({ data }) => {
        if (!cancelled) setEnabled(data?.enabled === true);
      })
      // Unknown state: keep the form hidden.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('sending');
    try {
      await axios.post(`${API}/api/newsletter/subscribe`, {
        email,
        website,
        language: i18n.language?.startsWith('en') ? 'en' : 'de',
      });
      setEmail('');
      setStatus('success');
    } catch (error) {
      setStatus(error.response?.status === 400 ? 'invalid' : 'error');
    }
  };

  if (!enabled) return null;

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 flex flex-col gap-2 max-w-md mx-auto md:mx-0"
    >
      <label
        htmlFor="newsletter-email"
        className="text-lg font-bold text-primary"
      >
        {t('footer.newsletter.title')}
        <span className="sr-only">: {t('footer.newsletter.label')}</span>
      </label>
      <div className="join w-full">
        <input
          id="newsletter-email"
          type="email"
          name="email"
          required
          maxLength={255}
          autoComplete="email"
          placeholder={t('footer.newsletter.placeholder')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input input-bordered join-item rounded-none w-full min-w-0"
        />
        <button
          type="submit"
          disabled={status === 'sending'}
          className="btn btn-primary join-item rounded-none"
        >
          {t('footer.newsletter.submit')}
        </button>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px">
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      <p className="text-sm">
        {t('footer.newsletter.consent')}{' '}
        <Link to="/datenschutz" className="underline hover:text-primary">
          {t('footer.newsletter.privacyLink')}
        </Link>
        .
      </p>
      <p role="status" className="text-sm font-semibold">
        {status === 'success' && t('footer.newsletter.success')}
        {status === 'invalid' && t('footer.newsletter.invalid')}
        {status === 'error' && t('footer.newsletter.error')}
      </p>
    </form>
  );
};

export default NewsletterSignup;
