'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUser } from '../../contexts/UserContext.jsx';
import { useForm } from 'react-hook-form';
import { FaX, FaEnvelope, FaKey } from 'react-icons/fa6';
import { apiErrorMessage } from '@/lib/api-error-message';

// A wrong password and a malformed email get the same answer, like the API.
const LOGIN_ERRORS = { 400: 'login.errors.wrong', 401: 'login.errors.wrong' };

const LoginForm = () => {
  const { t } = useTranslation();
  const { login } = useUser();
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm();
  const [error, setError] = useState('');

  const onSubmit = async (data) => {
    setError('');
    const result = await login(data);
    if (!result?.success) {
      setError(
        apiErrorMessage(t, result?.error, 'login.errors.failed', LOGIN_ERRORS)
      );
      return;
    }
    document.getElementById('login-form').close();
    reset();
  };

  return (
    <dialog id="login-form" className="modal card">
      <div className="modal-box rounded-none bg-neutral border-4 border-primary">
        <form method="dialog">
          <button
            aria-label="Schließen"
            className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2 text-gray-200"
          >
            <FaX className="font-bold text-2xl" />
          </button>
        </form>
        <form
          className="card-body p-4 sm:p-14 gap-4"
          onSubmit={handleSubmit(onSubmit)}
        >
          <label
            htmlFor="email"
            className="input input-bordered flex items-center gap-2 rounded-none border border-primary hover:border-primary focus-within:border-primary bg-neutral"
          >
            <FaEnvelope className="text-gray-200 font-semibold text-2xl" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t('login.email')}
              className="grow font-semibold text-gray-200"
              defaultValue=""
              required
              {...register('email', { required: true })}
            />
          </label>
          <label
            htmlFor="password"
            className="input input-bordered flex items-center gap-2 rounded-none border border-primary hover:border-primary focus-within:border-primary bg-neutral"
          >
            <FaKey className="text-gray-200 font-semibold text-2xl" />
            <input
              id="password"
              name="password"
              type="password"
              placeholder={t('login.password')}
              className="grow font-semibold text-gray-200"
              autoComplete="off"
              defaultValue=""
              required
              minLength="8"
              {...register('password', { required: true })}
            />
          </label>
          {error && (
            <p role="alert" className="text-error font-semibold">
              {error}
            </p>
          )}
          <div className="flex flex-col mt-6">
            <button
              className="btn btn-primary rounded-none text-semibold text-xl"
              disabled={isSubmitting}
            >
              {t('login.loginButton')}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};

export default LoginForm;
