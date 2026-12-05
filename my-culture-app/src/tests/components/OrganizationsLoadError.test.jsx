import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const axiosGet = vi.hoisted(() => vi.fn());
vi.mock('axios', () => ({ default: { get: axiosGet } }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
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

// The cards are not under test here.
vi.mock('../../components/organization/OrganizationCards', () => ({
  default: ({ organization }) => <article>{organization.name}</article>,
}));

import Organizations from '../../views/Organizations.jsx';
import OrganizationList from '../../components/organization/OrganizationsList.jsx';

beforeEach(() => {
  axiosGet.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe.each([
  ['organisations page', Organizations],
  ['start page section', OrganizationList],
])('%s', (_name, Component) => {
  it('shows an error with retry instead of "no organisations"', async () => {
    axiosGet.mockRejectedValueOnce(new Error('Network Error'));
    render(<Component />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'organizations.loadError'
    );
    expect(
      screen.queryByText('organizations.noOrganizations')
    ).not.toBeInTheDocument();
  });

  it('loads again on retry', async () => {
    axiosGet
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({ data: [{ id: 1, name: 'Theater Nord' }] });
    render(<Component />);

    await userEvent.click(
      await screen.findByRole('button', { name: 'organizations.retry' })
    );

    expect(await screen.findByText('Theater Nord')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(axiosGet).toHaveBeenCalledTimes(2);
  });
});
