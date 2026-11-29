'use client';

import axios from 'axios';
import { toast } from 'react-toastify';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API = process.env.NEXT_PUBLIC_BACKEND ?? '';
const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
});

// Newsletter subscribers (super admins only). Same table and pagination as
// the newsletter list.
const SubscriberList = () => {
  const { t } = useTranslation();
  const [subscribers, setSubscribers] = useState([]);
  const [confirmedCount, setConfirmedCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPreviousPage, setHasPreviousPage] = useState(false);
  const [search, setSearch] = useState('');
  const pageNumbers = [...Array(pages + 1).keys()].slice(1);

  const fetchSubscribers = useCallback(() => {
    axios
      .get(`${API}/api/subscribers`, {
        params: { page, search },
        headers: authHeaders(),
      })
      .then(({ data }) => {
        setSubscribers(data.results);
        setConfirmedCount(data.confirmedCount);
        setPages(Math.max(1, data.totalPages));
        setHasNextPage(data.hasNextPage);
        setHasPreviousPage(data.hasPreviousPage);
      })
      .catch(() => {
        setSubscribers([]);
        setPages(1);
        setHasNextPage(false);
        setHasPreviousPage(false);
        toast.error(t('admin.subscribers.fetchError'));
      });
  }, [page, search, t]);

  useEffect(() => {
    fetchSubscribers();
  }, [fetchSubscribers]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleDelete = async (subscriber) => {
    if (
      !window.confirm(
        t('admin.messages.confirmDelete', { name: subscriber.email })
      )
    ) {
      return;
    }
    try {
      await axios.delete(`${API}/api/subscribers/${subscriber.id}`, {
        headers: authHeaders(),
      });
      toast.success(t('admin.subscribers.deleted'));
      fetchSubscribers();
    } catch {
      toast.error(t('admin.subscribers.deleteError'));
    }
  };

  return (
    <div className="overflow-x-auto flex flex-col max-w-screen-xl w-full justify-center items-center gap-4">
      <p className="w-full text-center">
        {t('admin.subscribers.confirmedCount', { count: confirmedCount })}
      </p>
      <label className="input input-bordered flex items-center gap-2 w-full">
        {' '}
        {t('admin.tables.search')}
        <input
          type="search"
          className="grow"
          placeholder={t('admin.tables.searchPlaceholder')}
          value={search}
          onChange={handleSearch}
        />
      </label>

      <table className="table table-xs table-zebra mb-4">
        <thead className="bg-secondary text-white">
          <tr>
            <th>{t('admin.tables.email')}</th>
            <th>{t('admin.subscribers.status')}</th>
            <th className="hidden sm:table-cell">
              {t('admin.subscribers.signedUp')}
            </th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {subscribers.map((subscriber) => (
            <tr key={subscriber.id}>
              <th>{subscriber.email}</th>
              <td>
                {subscriber.confirmedAt
                  ? t('admin.subscribers.confirmed')
                  : t('admin.subscribers.pending')}
              </td>
              <td className="hidden sm:table-cell">
                {new Date(subscriber.createdAt).toLocaleDateString()}
              </td>
              <td>
                <button
                  className="btn btn-ghost btn-xs hover:bg-transparent hover:text-error transform duration-300 transition-colors"
                  onClick={() => handleDelete(subscriber)}
                  type="button"
                >
                  {t('admin.tables.delete')}
                </button>
              </td>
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
        {pageNumbers.map((pageNumber) => (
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

export default SubscriberList;
