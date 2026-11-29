'use client';

import axios from 'axios';
import { toast } from 'react-toastify';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from '@/lib/router';

const API = process.env.NEXT_PUBLIC_BACKEND ?? '';
const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
});

const NewsletterList = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [newsletters, setNewsletters] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPreviousPage, setHasPreviousPage] = useState(false);
  const [search, setSearch] = useState('');
  const pageNumbers = [...Array(pages + 1).keys()].slice(1);

  const fetchNewsletters = useCallback(() => {
    axios
      .get(`${API}/api/newsletters`, {
        params: { page, search },
        headers: authHeaders(),
      })
      .then(({ data }) => {
        setNewsletters(data.results);
        setPages(Math.max(1, data.totalPages));
        setHasNextPage(data.hasNextPage);
        setHasPreviousPage(data.hasPreviousPage);
      })
      .catch(() => {
        setNewsletters([]);
        setPages(1);
        setHasNextPage(false);
        setHasPreviousPage(false);
        toast.error(t('admin.newsletter.fetchError'));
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
      await axios.delete(`${API}/api/newsletters/${newsletter.id}`, {
        headers: authHeaders(),
      });
      toast.success(t('admin.newsletter.deleted'));
      fetchNewsletters();
    } catch {
      toast.error(t('admin.newsletter.deleteError'));
    }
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
            <th></th>
            <th></th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {newsletters &&
            newsletters.map((newsletter) => (
              <tr key={newsletter.id}>
                <th>{newsletter.subject}</th>
                <th>
                  <button
                    className="btn btn-ghost btn-xs hover:bg-transparent hover:text-primary transform duration-300 transition-colors"
                    onClick={() => handleDelete(newsletter)}
                    type="button"
                  >
                    löschen
                  </button>
                </th>
                <th>
                  <button
                    className="btn btn-ghost btn-xs hover:bg-transparent hover:text-primary transform duration-300 transition-colors"
                    onClick={() =>
                      navigate(`/dashboard/newsletter/${newsletter.id}`)
                    }
                    type="button"
                  >
                    bearbeiten
                  </button>
                </th>
                <th>
                  {/* Sending follows in the next step. */}
                  <button
                    className="btn btn-ghost btn-xs hover:bg-transparent hover:text-primary transform duration-300 transition-colors"
                    type="button"
                    disabled
                    title={t('admin.newsletter.sendingSoon')}
                  >
                    senden
                  </button>
                </th>
              </tr>
            ))}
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
