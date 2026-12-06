'use client';

import BlockNoteEditor from '../editor/Editor.tsx';
import { toast } from 'react-toastify';
import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { useNavigate } from '@/lib/router';
import { authHeaders } from '@/lib/auth-headers';
import { apiErrorMessage } from '@/lib/api-error-message';

// Create a newsletter, or edit one when `newsletterId` is given.
const NewNewsletter = ({ newsletterId }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [subject, setSubject] = useState('');
  // The editor starts with these blocks; it is only shown once they are
  // loaded, because it reads them when it mounts.
  const [initialBlocks, setInitialBlocks] = useState(
    newsletterId ? null : undefined
  );
  const content = useRef({ blocks: [], html: '' });

  // Load once per newsletter. `navigate` and `t` are left out of the
  // dependencies on purpose: useNavigate returns a new function on every
  // render, and reloading would overwrite what is being typed.
  useEffect(() => {
    if (!newsletterId) return;
    let cancelled = false;
    axios
      .get(`/api/newsletters/${newsletterId}`, { headers: authHeaders() })
      .then(({ data }) => {
        if (cancelled) return;
        if (data.sendStartedAt) {
          // Sent newsletters stay as they were sent; copy them instead.
          toast.error(t('admin.newsletter.errorLocked'));
          navigate('/dashboard/newsletter');
          return;
        }
        setSubject(data.subject);
        // Kept as they are when only the subject is changed.
        content.current = { blocks: data.content, html: data.html };
        setInitialBlocks(data.content);
      })
      .catch((error) => {
        if (cancelled) return;
        toast.error(apiErrorMessage(t, error, 'admin.newsletter.loadError'));
        navigate('/dashboard/newsletter');
      });
    return () => {
      cancelled = true;
    };
  }, [newsletterId]);

  const handleChange = (e) => {
    setSubject(e.target.value);
  };

  const handleContentChange = (blocks, html) => {
    content.current = { blocks, html };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const data = {
        subject,
        content: content.current.blocks,
        html: content.current.html,
      };
      if (newsletterId) {
        await axios.put(`/api/newsletters/${newsletterId}`, data, {
          headers: authHeaders(),
        });
        toast.success(t('admin.newsletter.updated'));
      } else {
        await axios.post(`/api/newsletters`, data, {
          headers: authHeaders(),
        });
        toast.success(t('admin.newsletter.created'));
        setSubject('');
      }
      navigate('/dashboard/newsletter');
    } catch (error) {
      toast.error(
        apiErrorMessage(t, error, 'admin.newsletter.saveError', {
          locked: 'admin.newsletter.errorLocked',
        })
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      className="flex flex-col w-full max-w-screen-xl m-auto gap-4 mb-10"
      onSubmit={handleSubmit}
    >
      <label className="input input-bordered flex items-center gap-2 rounded-none">
        Titel
        <input
          type="text"
          name="title"
          className="grow"
          placeholder="Neuer Newsletter"
          value={subject}
          onChange={handleChange}
          required
          maxLength={255}
        />
      </label>
      {initialBlocks !== null && (
        <BlockNoteEditor
          content={initialBlocks}
          onChange={handleContentChange}
        />
      )}
      <button
        type="submit"
        className="btn btn-base-100 rounded-none"
        disabled={loading || initialBlocks === null}
      >
        Speichern
      </button>
    </form>
  );
};

export default NewNewsletter;
