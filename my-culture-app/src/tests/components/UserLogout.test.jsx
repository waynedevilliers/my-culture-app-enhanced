import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const axiosPost = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
vi.mock('axios', () => ({ default: { post: axiosPost, get: vi.fn() } }));
vi.mock('react-toastify', () => ({ toast: { error: toastError } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

import { UserProvider, useUser } from '../../contexts/UserContext.jsx';

function LogoutButton() {
  const { logout } = useUser();
  return <button onClick={logout}>logout</button>;
}

const renderAndLogOut = async () => {
  render(
    <UserProvider>
      <LogoutButton />
    </UserProvider>
  );
  await userEvent.click(screen.getByRole('button', { name: 'logout' }));
  await waitFor(() => expect(axiosPost).toHaveBeenCalled());
};

const failure = (status) =>
  Object.assign(new Error('Request failed'), {
    response: status ? { status } : undefined,
  });

beforeEach(() => {
  axiosPost.mockReset();
  toastError.mockReset();
  // No stored token: the provider does not call /api/auth/me on mount.
  localStorage.clear();
});

describe('logout', () => {
  it('ends the session on the server and forgets the token', async () => {
    axiosPost.mockResolvedValueOnce({ data: {} });
    await renderAndLogOut();

    expect(axiosPost).toHaveBeenCalledWith(
      '/api/auth/logout',
      null,
      expect.anything()
    );
    expect(localStorage.getItem('token')).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
  });

  it.each([
    ['the server fails', failure(500)],
    ['the browser is offline', failure()],
  ])('says so when %s, and still forgets the token', async (_case, error) => {
    axiosPost.mockRejectedValueOnce(error);
    await renderAndLogOut();

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith('login.errors.logoutFailed')
    );
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('stays quiet when the session had already ended (401)', async () => {
    axiosPost.mockRejectedValueOnce(failure(401));
    await renderAndLogOut();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(toastError).not.toHaveBeenCalled();
  });
});
