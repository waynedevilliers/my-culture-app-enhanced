import type { Metadata } from 'next';
import NewsletterAction from '@/views/NewsletterAction.jsx';

// Personal link from an email: not indexed, and the token is not passed on
// to other sites.
export const metadata: Metadata = {
  title: 'Newsletter',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <NewsletterAction action="unsubscribe" token={token} />;
}
