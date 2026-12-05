import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options ? `${key} ${options.code}` : key),
  }),
}));

vi.mock('@/lib/router', () => ({
  Link: ({ to, children, ...props }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

import ErrorNotice from '../../views/ErrorNotice.jsx';

describe('ErrorNotice', () => {
  it('404: says the page was not found and links home, without retry', () => {
    render(<ErrorNotice kind="notFound" />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'errorPage.notFoundTitle' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'errorPage.home' })
    ).toHaveAttribute('href', '/');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'info@culture-academy.org' })
    ).toHaveAttribute('href', 'mailto:info@culture-academy.org');
  });

  it('error: offers retry and shows the error code', async () => {
    const onRetry = vi.fn();
    render(<ErrorNotice kind="error" onRetry={onRetry} code="1234567" />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'errorPage.errorTitle' })
    ).toBeInTheDocument();
    expect(screen.getByText('errorPage.code 1234567')).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'errorPage.retry' })
    );
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('error without a code shows no code line', () => {
    render(<ErrorNotice kind="error" onRetry={() => {}} />);
    expect(screen.queryByText(/errorPage.code/)).not.toBeInTheDocument();
  });
});
