'use client';

import { useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';

const API = process.env.NEXT_PUBLIC_BACKEND ?? '';

// Pages behind the links in newsletter emails: confirm a subscription or
// unsubscribe. The action needs a click on the button, so mail scanners that
// open links do not confirm or unsubscribe anyone.
const ACTIONS = {
  confirm: {
    endpoint: '/api/newsletter/confirm',
    title: 'newsletter.confirmTitle',
    intro: 'newsletter.confirmIntro',
    button: 'newsletter.confirmButton',
    done: 'newsletter.confirmed',
  },
  unsubscribe: {
    endpoint: '/api/newsletter/unsubscribe',
    title: 'newsletter.unsubscribeTitle',
    intro: 'newsletter.unsubscribeIntro',
    button: 'newsletter.unsubscribeButton',
    done: 'newsletter.unsubscribed',
  },
};

const MESSAGES = {
  invalid: 'newsletter.invalidLink',
  error: 'newsletter.error',
  disabled: 'newsletter.disabled',
};

const NewsletterAction = ({ action, token }) => {
  const { t } = useTranslation();
  const config = ACTIONS[action];
  const [status, setStatus] = useState('idle');

  const handleClick = async () => {
    setStatus('sending');
    try {
      await axios.post(`${API}${config.endpoint}`, { token });
      setStatus('done');
    } catch (error) {
      const code = error.response?.status;
      if (code === 410) setStatus('disabled');
      else setStatus(code === 400 || code === 404 ? 'invalid' : 'error');
    }
  };

  return (
    <main className="relative scroll-mt-24">
      <div className="max-w-xl mx-auto pt-12 pb-16 min-h-screen px-4">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-800 mb-6 text-center">
          {t(config.title)}
        </h1>

        {status === 'done' ? (
          <p
            role="status"
            className="p-4 bg-green-50 rounded-lg text-green-800 text-center"
          >
            {t(config.done)}
          </p>
        ) : (
          <div className="bg-white rounded-3xl shadow-xl p-4 sm:p-8 space-y-6 text-center">
            <p className="text-lg text-gray-600">{t(config.intro)}</p>
            <button
              type="button"
              onClick={handleClick}
              disabled={status === 'sending'}
              className="inline-flex items-center gap-3 bg-gradient-to-r from-primary to-secondary text-white px-8 py-4 rounded-xl font-semibold text-lg hover:shadow-lg transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t(config.button)}
            </button>
            {['invalid', 'error', 'disabled'].includes(status) && (
              <p
                role="alert"
                className="p-4 bg-blue-50 rounded-lg text-blue-800"
              >
                {t(MESSAGES[status])}
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  );
};

export default NewsletterAction;
