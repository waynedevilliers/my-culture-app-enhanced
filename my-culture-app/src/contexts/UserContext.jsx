'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { getUserInitials } from '../utils/userUtils.js';
import { authHeaders } from '@/lib/auth-headers';

// The API uses ADMIN / SUPER_ADMIN; the UI was written for admin / superAdmin.
const UI_ROLES = {
  ADMIN: 'admin',
  SUPER_ADMIN: 'superAdmin',
  MODERATOR: 'moderator',
  USER: 'user',
};

export const DASHBOARD_ROLES = ['admin', 'superAdmin'];

function toUiUser(apiUser) {
  if (!apiUser) return null;
  return {
    ...apiUser,
    role: UI_ROLES[apiUser.role] ?? apiUser.role,
    phoneNumber: apiUser.phoneNumber ?? apiUser.phone ?? '',
  };
}

const UserContext = createContext(undefined);

export function useUser() {
  return useContext(UserContext);
}

export function UserProvider({ children }) {
  const { t } = useTranslation();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [initials, setInitials] = useState(null);

  async function login(payload) {
    try {
      const response = await axios.post('/api/auth/login', payload);
      setUser(toUiUser(response.data.data.user));
      localStorage.setItem('token', response.data.data.token);
      return { success: true };
    } catch (error) {
      // The caller turns this into a translated message (apiErrorMessage).
      return { success: false, error };
    }
  }

  async function logout() {
    // End the session on the server too, so a copied token stops working.
    // The browser forgets the token either way.
    const headers = authHeaders();
    setUser(null);
    localStorage.removeItem('token');
    try {
      await axios.post('/api/auth/logout', null, { headers });
    } catch (error) {
      // A 401 means the session had already ended. Otherwise (offline, server
      // error) the token stays valid until it expires: say so, and point to
      // the password change, which ends every session.
      if (error?.response?.status !== 401) {
        toast.error(t('login.errors.logoutFailed'));
      }
    }
  }

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      axios
        .get('/api/auth/me', {
          headers: authHeaders(),
        })
        .then(({ data }) => {
          setUser(toUiUser(data.data));
        })
        .catch(() => {
          setUser(null);
        })
        .finally(() => setIsLoading(false));
    } else {
      setUser(null);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setInitials(getUserInitials(user.firstName, user.lastName));
    } else setInitials(null);
  }, [user]);

  return (
    <UserContext.Provider
      value={{ user, login, logout, isLoading, initials, setUser }}
    >
      {children}
    </UserContext.Provider>
  );
}
