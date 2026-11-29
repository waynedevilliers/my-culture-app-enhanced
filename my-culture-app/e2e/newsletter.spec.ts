import { test, expect, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@myculture.app';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? '';

async function loginAsSuperAdmin(page: Page) {
  const response = await page.request.post('/api/auth/login', {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(response.status()).toBe(200);
  const { token } = (await response.json()).data;
  await page.goto('/');
  await page.evaluate((t) => localStorage.setItem('token', t), token);
  return token as string;
}

test('footer sign-up asks the visitor to confirm by email', async ({
  page,
}) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await footer
    .getByRole('textbox', { name: /Newsletter/ })
    .fill(`e2e-${Date.now()}@example.com`);
  await footer.getByRole('button', { name: 'Anmelden' }).click();
  await expect(footer.getByRole('status')).toContainText(
    'Bitte bestätigen Sie die Anmeldung'
  );
});

test('a confirmation link that does not exist is refused', async ({ page }) => {
  await page.goto(`/newsletter/confirm/${'x'.repeat(32)}`);
  await page.getByRole('button', { name: 'Anmeldung bestätigen' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Dieser Link ist nicht mehr gültig'
  );
});

test.describe('dashboard', () => {
  // One run on desktop is enough; mobile uses the same pages.
  test.skip(({ isMobile }) => isMobile, 'Covered on desktop.');

  test('newsletter: create -> list -> edit -> delete', async ({ page }) => {
    const subject = `E2E Newsletter ${Date.now()}`;
    await loginAsSuperAdmin(page);

    await page.goto('/dashboard/new-newsletter');
    await page.getByRole('textbox', { name: 'Titel' }).fill(subject);
    await page.locator('.bn-editor').click();
    await page.keyboard.type('Hallo aus dem Test');
    await page.getByRole('button', { name: 'Speichern' }).click();

    await expect(page).toHaveURL(/\/dashboard\/newsletter$/);
    const row = page.getByRole('row', { name: new RegExp(subject) });
    await expect(row).toBeVisible();

    // Edit: the saved text is loaded into the editor; change the subject.
    await row.getByRole('button', { name: 'bearbeiten' }).click();
    await expect(page.locator('.bn-editor')).toContainText(
      'Hallo aus dem Test'
    );
    await page.getByRole('textbox', { name: 'Titel' }).fill(`${subject} (neu)`);
    await page.getByRole('button', { name: 'Speichern' }).click();
    const edited = page.getByRole('row', {
      name: new RegExp(`${subject} \\(neu\\)`),
    });
    await expect(edited).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    await edited.getByRole('button', { name: 'löschen' }).click();
    await expect(edited).toHaveCount(0);
  });

  test('subscribers page lists confirmed subscribers', async ({ page }) => {
    await loginAsSuperAdmin(page);
    await page.goto('/dashboard/subscribers');
    await expect(
      page.getByRole('heading', { name: 'Abonnenten' })
    ).toBeVisible();
    await expect(page.getByText(/Bestätigte Abonnenten: \d+/)).toBeVisible();
  });
});
