import type { Metadata } from 'next';
import ErrorNotice from '@/views/ErrorNotice.jsx';

// Unknown addresses, and every page that calls notFound() (for example a
// certificate link that does not exist; a turned-off link shows its own
// notice instead).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <ErrorNotice kind="notFound" />;
}
