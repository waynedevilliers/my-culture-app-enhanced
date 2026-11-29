// Site-wide switches stored in the database (table SiteSettings, one row),
// so a super admin can change them in the dashboard without a redeploy.

import { prisma } from './prisma';

const SETTINGS_ID = 1;

/** Whether the newsletter is shown on the website. Off until switched on. */
export async function isNewsletterEnabled(): Promise<boolean> {
  const settings = await prisma.siteSettings.findUnique({
    where: { id: SETTINGS_ID },
    select: { newsletterEnabled: true },
  });
  return settings?.newsletterEnabled ?? false;
}

export async function setNewsletterEnabled(enabled: boolean): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, newsletterEnabled: enabled },
    update: { newsletterEnabled: enabled },
  });
}
