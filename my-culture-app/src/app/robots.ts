import type { MetadataRoute } from 'next';
import { isComingSoon } from '@/lib/site-mode';

// While the site is in coming-soon mode, search engines are asked to leave
// it out. Read per request, so switching the mode needs only a redeploy.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  if (isComingSoon()) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/' } };
}
