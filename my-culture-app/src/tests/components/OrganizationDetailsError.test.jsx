import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const axiosGet = vi.hoisted(() => vi.fn());
vi.mock('axios', () => ({ default: { get: axiosGet } }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

vi.mock('@/lib/router', () => ({
  useParams: () => ({ id: '10' }),
  Link: ({ to, children, ...rest }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

// Animations are not under test: motion.div and friends become plain
// elements without the animation props.
vi.mock('framer-motion', async () => {
  const React = await import('react');
  const ANIMATION_PROPS = [
    'initial',
    'animate',
    'exit',
    'transition',
    'whileInView',
    'whileHover',
    'whileTap',
    'viewport',
    'variants',
  ];
  const plain = (tag) =>
    function Plain(props) {
      const rest = { ...props };
      ANIMATION_PROPS.forEach((name) => delete rest[name]);
      return React.createElement(tag, rest);
    };
  return { motion: new Proxy({}, { get: (_target, tag) => plain(tag) }) };
});

import OrganizationDetails from '../../views/OrganizationDetails.jsx';

const failure = (status, data = {}) =>
  Object.assign(new Error('Request failed'), { response: { status, data } });

beforeEach(() => {
  axiosGet.mockReset();
});

describe('organisation page errors', () => {
  it('says "not found" for a 404, without the English API text', async () => {
    axiosGet.mockRejectedValueOnce(
      failure(404, { message: 'Organization not found' })
    );
    render(<OrganizationDetails />);

    expect(
      await screen.findByRole('heading', {
        name: 'organizationDetails.notFound',
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Organization not found')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers a retry when the server fails, and loads on retry', async () => {
    axiosGet
      .mockRejectedValueOnce(
        failure(500, { message: 'An unexpected error occurred' })
      )
      .mockResolvedValueOnce({
        data: { id: 10, name: 'Theater Nord', description: 'Bühne' },
      });
    render(<OrganizationDetails />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'organizationDetails.loadError'
    );
    expect(
      screen.queryByText('An unexpected error occurred')
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'organizations.retry' })
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Theater Nord' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(axiosGet).toHaveBeenCalledTimes(2);
  });

  it('offers a retry for other client errors such as 400', async () => {
    axiosGet.mockRejectedValueOnce(failure(400, { message: 'Bad request' }));
    render(<OrganizationDetails />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'organizationDetails.loadError'
    );
    expect(
      screen.queryByRole('heading', { name: 'organizationDetails.notFound' })
    ).not.toBeInTheDocument();
  });

  it('treats a network failure as a load error, not as "not found"', async () => {
    axiosGet.mockRejectedValueOnce(new Error('Network Error'));
    render(<OrganizationDetails />);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'organizationDetails.notFound' })
    ).not.toBeInTheDocument();
  });
});
