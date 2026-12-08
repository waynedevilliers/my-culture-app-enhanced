'use client';

import axios from 'axios';
import { toast } from 'react-toastify';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from '@/lib/router';
import { authHeaders } from '@/lib/auth-headers';
import { apiErrorMessage } from '@/lib/api-error-message';

// After this many batches without progress the page stops and asks to try
// again later.
const MAX_STALLED_BATCHES = 5;

const ERROR_KEYS = {
  newsletter_off: 'admin.newsletter.errorOff',
  no_smtp: 'admin.newsletter.errorNoSmtp',
  no_subscribers: 'admin.newsletter.errorNoSubscribers',
  locked: 'admin.newsletter.errorLocked',
  sending: 'admin.newsletter.errorSending',
  send_failed: 'admin.newsletter.testError',
};

const BUTTON =
  'btn btn-ghost btn-xs hover:bg-transparent hover:text-primary transform duration-300 transition-colors';

const NewsletterList = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [newsletters, setNewsletters] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPreviousPage, setHasPreviousPage] = useState(false);
  const [search, setSearch] = useState('');
  // The newsletter being sent and its progress, while the page sends.
  const [sending, setSending] = useState(null);
  const [busy, setBusy] = useState(false);
  const pageNumbers = [...Array(pages + 1).keys()].slice(1);

  const fetchNewsletters = useCallback(() => {
    axios
      .get(`/api/newsletters`, {
        params: { page, search },
        headers: authHeaders(),
      })
      .then(({ data }) => {
        setNewsletters(data.results);
        setPages(Math.max(1, data.totalPages));
        setHasNextPage(data.hasNextPage);
        setHasPreviousPage(data.hasPreviousPage);
      })
      .catch((error) => {
        setNewsletters([]);
        setPages(1);
        setHasNextPage(false);
        setHasPreviousPage(false);
        toast.error(apiErrorMessage(t, error, 'admin.newsletter.fetchError'));
      });
  }, [page, search, t]);

  useEffect(() => {
    fetchNewsletters();
  }, [fetchNewsletters]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleDelete = async (newsletter) => {
    if (
      !window.confirm(
        t('admin.messages.confirmDelete', { name: newsletter.subject })
      )
    ) {
      return;
    }
    try {
      await axios.delete(`/api/newsletters/${newsletter.id}`, {
        headers: authHeaders(),
      });
      toast.success(t('admin.newsletter.deleted'));
      fetchNewsletters();
    } catch (error) {
      toast.error(errorMessage(error, 'admin.newsletter.deleteError'));
    }
  };

  // Refusals the server explains with a code (see route-errors `refused`).
  const errorMessage = (error, fallback) =>
    apiErrorMessage(t, error, fallback, ERROR_KEYS);

  const handleTest = async (newsletter) => {
    setBusy(true);
    try {
      const { data } = await axios.post(
        `/api/newsletters/${newsletter.id}/test`,
        {},
        { headers: authHeaders() }
      );
      toast.success(t('admin.newsletter.testSent', { email: data.to }));
    } catch (error) {
      toast.error(errorMessage(error, 'admin.newsletter.testError'));
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (newsletter) => {
    setBusy(true);
    try {
      const { data } = await axios.post(
        `/api/newsletters/${newsletter.id}/copy`,
        {},
        { headers: authHeaders() }
      );
      toast.success(t('admin.newsletter.copied'));
      navigate(`/dashboard/newsletter/${data.id}`);
    } catch (error) {
      toast.error(errorMessage(error, 'admin.newsletter.copyError'));
    } finally {
      setBusy(false);
    }
  };

  // Start (or resume) sending, then send batch after batch until done. The
  // page has to stay open; if it is closed, "weiter senden" carries on.
  const handleSend = async (newsletter, resume = false) => {
    if (
      !resume &&
      !window.confirm(
        t('admin.newsletter.confirmSend', { subject: newsletter.subject })
      )
    ) {
      return;
    }
    setBusy(true);
    setSending({ id: newsletter.id, progress: null });
    const url = `/api/newsletters/${newsletter.id}/send`;
    const config = { headers: authHeaders() };
    try {
      let { data } = await axios.post(url, {}, config);
      let stalled = 0;
      while (!data.done) {
        setSending({ id: newsletter.id, progress: data });
        const before = data.remaining;
        ({ data } = await axios.post(`${url}/batch`, {}, config));
        // Another tab may hold the remaining emails; do not spin forever.
        stalled = data.remaining === before ? stalled + 1 : 0;
        if (stalled >= MAX_STALLED_BATCHES) {
          toast.warning(t('admin.newsletter.sendPaused'));
          return;
        }
      }
      toast.success(
        t('admin.newsletter.sendDone', { sent: data.sent, total: data.total })
      );
      if (data.failed > 0) {
        toast.warning(
          t('admin.newsletter.sendFailedSome', { failed: data.failed })
        );
      }
    } catch (error) {
      toast.error(errorMessage(error, 'admin.newsletter.sendError'));
    } finally {
      setSending(null);
      setBusy(false);
      fetchNewsletters();
    }
  };

  const statusText = (newsletter) => {
    if (sending?.id === newsletter.id) {
      const progress = sending.progress;
      return progress
        ? t('admin.newsletter.statusSending', {
            done: progress.total - progress.remaining,
            total: progress.total,
          })
        : t('admin.newsletter.statusStarting');
    }
    if (newsletter.sentAt) {
      const sent = t('admin.newsletter.statusSent', {
        date: new Date(newsletter.sentAt).toLocaleDateString(),
        count: newsletter.sentCount ?? 0,
        total: newsletter.recipientCount ?? 0,
      });
      return newsletter.failedCount
        ? `${sent}, ${t('admin.newsletter.statusFailed', {
            count: newsletter.failedCount,
          })}`
        : sent;
    }
    if (newsletter.sendStartedAt)
      return t('admin.newsletter.statusInterrupted');
    return t('admin.newsletter.statusDraft');
  };

  return (
    <div className="overflow-x-auto flex flex-col max-w-screen-xl w-full justify-center items-center gap-4">
      <label className="input input-bordered flex items-center gap-2 w-full">
        {' '}
        Search{' '}
        <input
          type="search"
          className="grow"
          placeholder="..."
          value={search}
          onChange={handleSearch}
        />
      </label>

      <table className="table table-xs table-zebra mb-4">
        <thead className="bg-secondary text-white">
          <tr>
            <th>Titel</th>
            <th>Status</th>
            <th></th>
            <th></th>
            <th></th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {newsletters &&
            newsletters.map((newsletter) => {
              const draft = !newsletter.sendStartedAt;
              const interrupted =
                newsletter.sendStartedAt && !newsletter.sentAt;
              return (
                <tr key={newsletter.id}>
                  <th>{newsletter.subject}</th>
                  <td>{statusText(newsletter)}</td>
                  <th>
                    {!interrupted && (
                      <button
                        className={BUTTON}
                        onClick={() => handleDelete(newsletter)}
                        disabled={busy}
                        type="button"
                      >
                        löschen
                      </button>
                    )}
                  </th>
                  <th>
                    {draft ? (
                      <button
                        className={BUTTON}
                        onClick={() =>
                          navigate(`/dashboard/newsletter/${newsletter.id}`)
                        }
                        disabled={busy}
                        type="button"
                      >
                        bearbeiten
                      </button>
                    ) : (
                      <button
                        className={BUTTON}
                        onClick={() => handleCopy(newsletter)}
                        disabled={busy}
                        type="button"
                      >
                        {t('admin.newsletter.copy')}
                      </button>
                    )}
                  </th>
                  <th>
                    {draft && (
                      <button
                        className={BUTTON}
                        onClick={() => handleTest(newsletter)}
                        disabled={busy}
                        type="button"
                      >
                        {t('admin.newsletter.test')}
                      </button>
                    )}
                  </th>
                  <th>
                    {draft && (
                      <button
                        className={BUTTON}
                        onClick={() => handleSend(newsletter)}
                        disabled={busy}
                        type="button"
                      >
                        senden
                      </button>
                    )}
                    {interrupted && (
                      <button
                        className={BUTTON}
                        onClick={() => handleSend(newsletter, true)}
                        disabled={busy}
                        type="button"
                      >
                        {t('admin.newsletter.resume')}
                      </button>
                    )}
                  </th>
                </tr>
              );
            })}
        </tbody>
      </table>

      <div className="join">
        <button
          className={
            hasPreviousPage ? 'join-item btn' : 'join-item btn btn-disabled'
          }
          onClick={() => setPage(page - 1)}
        >
          «
        </button>
        {pages &&
          pageNumbers.map((pageNumber) => (
            <button
              key={pageNumber}
              className={
                page === pageNumber
                  ? 'join-item btn btn-md btn-active'
                  : 'join-item btn btn-md'
              }
              onClick={() => setPage(pageNumber)}
            >
              {pageNumber}
            </button>
          ))}
        <button
          className={
            hasNextPage ? 'join-item btn' : 'join-item btn btn-disabled'
          }
          onClick={() => setPage(page + 1)}
        >
          »
        </button>
      </div>
    </div>
  );
};

export default NewsletterList;
