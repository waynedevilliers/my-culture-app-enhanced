import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { authHeaders } from '@/lib/auth-headers';
import { apiErrorMessage } from '@/lib/api-error-message';

export const usePaginatedApi = (endpoint, options = {}) => {
  const { t } = useTranslation();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPreviousPage, setHasPreviousPage] = useState(false);

  const {
    limit = 10,
    searchParams: rawSearchParams = {},
    includeAuth = true,
    onError,
    onSuccess,
  } = options;

  // Memoize searchParams to prevent infinite re-renders
  const searchParams = useMemo(
    () => rawSearchParams,
    [JSON.stringify(rawSearchParams)]
  );

  // Use ref to store the latest values to avoid dependency issues
  const optionsRef = useRef({
    endpoint,
    limit,
    searchParams,
    includeAuth,
    onError,
    onSuccess,
    t,
  });
  optionsRef.current = {
    endpoint,
    limit,
    searchParams,
    includeAuth,
    onError,
    onSuccess,
    t,
  };

  const fetchData = useCallback(async (pageNumber) => {
    setLoading(true);
    try {
      const { endpoint, limit, searchParams, includeAuth, onSuccess } =
        optionsRef.current;

      const params = new URLSearchParams({
        page: pageNumber,
        limit,
        ...searchParams,
      });

      const config = includeAuth
        ? {
            headers: authHeaders(),
          }
        : {};

      const response = await axios.get(`/api${endpoint}?${params}`, config);

      const {
        results,
        totalPages: pages,
        totalCount: count,
        hasNextPage: next,
        hasPreviousPage: prev,
      } = response.data;

      setData(results || []);
      setTotalPages(pages || 1);
      setTotalCount(count || 0);
      setHasNextPage(next || false);
      setHasPreviousPage(prev || false);

      if (onSuccess) onSuccess(response.data);
    } catch (error) {
      if (onError) {
        onError(error);
      } else {
        const { t } = optionsRef.current;
        toast.error(apiErrorMessage(t, error, 'admin.messages.loadFailed'));
      }

      // Reset to safe state on error
      setData([]);
      setTotalPages(1);
      setTotalCount(0);
      setHasNextPage(false);
      setHasPreviousPage(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(page);
  }, [fetchData, page, endpoint, limit, searchParams, includeAuth]);

  const goToPage = useCallback(
    (newPage) => {
      if (newPage >= 1 && newPage <= totalPages && newPage !== page) {
        setPage(newPage);
      }
    },
    [page, totalPages]
  );

  const nextPage = useCallback(() => {
    if (hasNextPage) goToPage(page + 1);
  }, [hasNextPage, page, goToPage]);

  const previousPage = useCallback(() => {
    if (hasPreviousPage) goToPage(page - 1);
  }, [hasPreviousPage, page, goToPage]);

  const refresh = useCallback(() => {
    fetchData(page);
  }, [fetchData, page]);

  const deleteItem = useCallback(
    async (id) => {
      try {
        const { endpoint, includeAuth } = optionsRef.current;
        const config = includeAuth
          ? {
              headers: authHeaders(),
            }
          : {};

        await axios.delete(`/api${endpoint}/${id}`, config);
        toast.success(t('admin.messages.deleteSuccess'));
        refresh();
      } catch (error) {
        toast.error(apiErrorMessage(t, error, 'admin.messages.deleteFailed'));
      }
    },
    [refresh, t]
  );

  return {
    data,
    loading,
    page,
    totalPages,
    totalCount,
    hasNextPage,
    hasPreviousPage,
    pageNumbers: Array.from({ length: totalPages }, (_, i) => i + 1),
    goToPage,
    nextPage,
    previousPage,
    refresh,
    deleteItem,
  };
};
