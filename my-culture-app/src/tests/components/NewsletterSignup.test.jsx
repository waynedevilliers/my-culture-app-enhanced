import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const axiosPost = vi.hoisted(() => vi.fn());
const axiosGet = vi.hoisted(() => vi.fn());
vi.mock('axios', () => ({ default: { post: axiosPost, get: axiosGet } }));

const language = vi.hoisted(() => ({ current: 'de' }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key) => key,
    i18n: { language: language.current },
  }),
}));

vi.mock('@/lib/router', () => ({
  Link: ({ to, children, ...props }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

import NewsletterSignup from '../../components/newsletter/NewsletterSignup.jsx';

const fillAndSubmit = async (email = 'maria@example.com') => {
  const user = userEvent.setup();
  render(<NewsletterSignup />);
  await screen.findByRole('textbox', { name: /footer.newsletter/ });
  await user.type(
    screen.getByRole('textbox', { name: /footer.newsletter/ }),
    email
  );
  await user.click(
    screen.getByRole('button', { name: 'footer.newsletter.submit' })
  );
};

describe('NewsletterSignup', () => {
  beforeEach(() => {
    language.current = 'de';
    axiosGet.mockResolvedValue({ data: { enabled: true } });
  });

  it('shows nothing while the newsletter is switched off', async () => {
    axiosGet.mockResolvedValue({ data: { enabled: false } });
    const { container } = render(<NewsletterSignup />);
    await vi.waitFor(() =>
      expect(axiosGet).toHaveBeenCalledWith('/api/newsletter/status')
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing when the status cannot be loaded', async () => {
    axiosGet.mockRejectedValue(new Error('offline'));
    const { container } = render(<NewsletterSignup />);
    await vi.waitFor(() => expect(axiosGet).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('sends the address with the page language and thanks the visitor', async () => {
    language.current = 'en-GB';
    axiosPost.mockResolvedValue({ data: {} });

    await fillAndSubmit();

    expect(axiosPost).toHaveBeenCalledWith('/api/newsletter/subscribe', {
      email: 'maria@example.com',
      website: '',
      language: 'en',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'footer.newsletter.success'
    );
    expect(
      screen.getByRole('textbox', { name: /footer.newsletter/ })
    ).toHaveValue('');
  });

  it('says so when the server refuses the address', async () => {
    axiosPost.mockRejectedValue({ response: { status: 400 } });

    await fillAndSubmit('maria@example');

    expect(await screen.findByRole('status')).toHaveTextContent(
      'footer.newsletter.invalid'
    );
  });

  it('shows a general error when the server fails', async () => {
    axiosPost.mockRejectedValue({ response: { status: 500 } });

    await fillAndSubmit();

    expect(await screen.findByRole('status')).toHaveTextContent(
      'footer.newsletter.error'
    );
  });

  it('links to the privacy policy', async () => {
    render(<NewsletterSignup />);
    expect(
      await screen.findByRole('link', { name: 'footer.newsletter.privacyLink' })
    ).toHaveAttribute('href', '/datenschutz');
  });

  it('keeps the honeypot field away from people and screen readers', async () => {
    const { container } = render(<NewsletterSignup />);
    await screen.findByRole('textbox', { name: /footer.newsletter/ });
    const honeypot = container.querySelector('input[name="website"]');
    expect(honeypot).toHaveAttribute('tabindex', '-1');
    expect(honeypot.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
