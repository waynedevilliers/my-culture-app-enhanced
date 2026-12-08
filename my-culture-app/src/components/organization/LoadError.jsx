'use client';

import { useTranslation } from 'react-i18next';

// Shown instead of the organisation cards (or one organisation's page) when
// they could not be loaded, so a failure does not look like "no
// organisations" or "not found".
/**
 * @param {object} props
 * @param {() => void} props.onRetry
 * @param {string} [props.messageKey] defaults to organizations.loadError
 */
const LoadError = ({ onRetry, messageKey = 'organizations.loadError' }) => {
  const { t } = useTranslation();

  return (
    <div role="alert" className="text-center py-16">
      <p className="text-lg text-gray-700 mb-6">{t(messageKey)}</p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        {t('organizations.retry')}
      </button>
    </div>
  );
};

export default LoadError;
