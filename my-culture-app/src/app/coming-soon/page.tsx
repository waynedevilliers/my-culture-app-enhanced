import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ComingSoon from '@/views/ComingSoon.jsx';
import { isComingSoon } from '@/lib/site-mode';

// Every page request is rewritten here while COMING_SOON=true (src/proxy.ts).
// Outside that mode the page does not exist.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function ComingSoonPage() {
  if (!isComingSoon()) notFound();
  return <ComingSoon />;
}
