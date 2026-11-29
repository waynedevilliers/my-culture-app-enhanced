// Coming-soon mode: with COMING_SOON=true (set in Vercel for Production only)
// production shows nothing but a holding page. The site is used on preview
// deployments (behind Vercel's login) and locally, where the variable is
// unset. Links created there (certificates, set password) point to that
// deployment, because APP_URL is set for Production only.

export const COMING_SOON_PATH = '/coming-soon';

/**
 * Pages that stay reachable in coming-soon mode: the holding page and the
 * legal pages, which a German association must show on any public page.
 */
const OPEN_PAGES = [COMING_SOON_PATH, '/impressum', '/datenschutz'];

export function isComingSoon(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.COMING_SOON === 'true';
}

export function isOpenInComingSoon(pathname: string): boolean {
  return OPEN_PAGES.includes(pathname.replace(/\/+$/, '') || '/');
}
