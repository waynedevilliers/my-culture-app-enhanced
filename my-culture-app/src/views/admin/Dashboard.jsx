'use client';

import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { authHeaders } from '@/lib/auth-headers';

const Dashboard = () => {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [, setLoading] = useState(false);

  const fetchUsers = async () => {
    const payload = {
      url: `/api/users`,
      config: {
        headers: authHeaders(),
      },
    };

    try {
      setLoading(true);
      axios
        .get(payload.url, payload.config)
        .then((res) => {
          setUsers(res.data);
        })
        .catch(() => {
          toast.error('Something went wrong. Please try again later.');
        });
    } catch {
      toast.error('Something went wrong. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchUsers();

    return () => {};
  }, []);

  return (
    <section
      id="dashboard"
      className="flex flex-col items-center h-screen relative gap-4 px-4"
    >
      <div className="max-w-screen-xl w-full h-full flex flex-col justify-center items-center border-b-4 border-neutral p-4">
        <div className="relative max-w-1/2 h-auto p-10">
          <img src="/logo/grow.png" alt="grow" className="w-[250px] h-auto" />
        </div>
      </div>

      <div className="max-w-screen-xl w-full h-auto flex flex-row flex-wrap justify-around items-center p-4 gap-4">
        {users && (
          <div className="flex flex-col justify-center items-center gap-4">
            <h2 className="text-2xl text-neutral opacity-80 font-bold">
              {t('admin.pages.usersCount', { count: users.totalCount })}
            </h2>
          </div>
        )}
      </div>
    </section>
  );
};

export default Dashboard;
