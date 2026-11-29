'use client';

import axios from 'axios';
import { toast } from 'react-toastify';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API = process.env.NEXT_PUBLIC_BACKEND ?? '';

// Switches the newsletter on or off on the website (super admins only).
// Off hides the footer form and refuses sign-ups; unsubscribing keeps
// working and nothing is deleted.
const NewsletterSwitch = () => {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    axios
      .get(`${API}/api/newsletter/status`)
      .then(({ data }) => setEnabled(data.enabled === true))
      .catch(() => toast.error(t('admin.newsletter.switchLoadError')));
  }, []);

  const handleChange = async (e) => {
    const next = e.target.checked;
    setSaving(true);
    try {
      const { data } = await axios.put(
        `${API}/api/newsletters/settings`,
        { enabled: next },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );
      setEnabled(data.enabled);
      toast.success(
        t(
          data.enabled
            ? 'admin.newsletter.switchedOn'
            : 'admin.newsletter.switchedOff'
        )
      );
    } catch {
      toast.error(t('admin.newsletter.switchError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-screen-xl w-full border border-gray-300 p-4 flex flex-col gap-2">
      <label className="flex items-center gap-4 cursor-pointer">
        <input
          type="checkbox"
          className="toggle toggle-primary"
          checked={enabled === true}
          disabled={enabled === null || saving}
          onChange={handleChange}
        />
        <span className="font-semibold">
          {t('admin.newsletter.switchLabel')}:{' '}
          {enabled === null
            ? '…'
            : t(enabled ? 'admin.newsletter.on' : 'admin.newsletter.off')}
        </span>
      </label>
      <p className="text-sm">{t('admin.newsletter.switchHint')}</p>
    </div>
  );
};

export default NewsletterSwitch;
