import { test, expect, type Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

// Read-only helpers on the test database: the confirmation token is only
// ever sent by email, so the test reads it where the app stores it.
const prisma = new PrismaClient();
test.afterAll(() => prisma.$disconnect());

async function tokenFor(email: string) {
  const subscriber = await prisma.subscriber.findUnique({
    where: { email },
    select: { token: true },
  });
  expect(subscriber, `no subscriber stored for ${email}`).not.toBeNull();
  return subscriber!.token;
}

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@example.org';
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

// The switch is site-wide, so every test that depends on it runs in this
// group: one after another, on desktop only (the mobile project runs at the
// same time), and always switched off again at the end.
test.describe('newsletter on the website', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(({ isMobile }) => isMobile, 'Switch state is global.');

  test.beforeAll(async () => {
    // Repeated local runs come from one address; start with a fresh limit.
    await prisma.rateLimiterFlexible.deleteMany({
      where: { key: { startsWith: 'newsletter' } },
    });
  });

  const switchTo = async (page: Page, token: string, enabled: boolean) => {
    const res = await page.request.put('/api/newsletters/settings', {
      data: { enabled },
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status()).toBe(200);
  };

  test('newsletter switch: off hides the form, on allows sign-up', async ({
    page,
  }) => {
    const token = await loginAsSuperAdmin(page);
    const setEnabled = (enabled: boolean) => switchTo(page, token, enabled);
    const footer = page.getByRole('contentinfo');
    const emailField = footer.getByRole('textbox', { name: /Newsletter/ });

    try {
      // Off: no form, and a confirmation link says the newsletter is off.
      await setEnabled(false);
      await page.goto('/');
      await expect(footer.getByText('Bleiben Sie verbunden!')).toBeVisible();
      await expect(emailField).toHaveCount(0);
      await page.goto(`/newsletter/confirm/${'x'.repeat(32)}`);
      await page.getByRole('button', { name: 'Anmeldung bestätigen' }).click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText(
        'zurzeit nicht verfügbar'
      );

      // On: the form is shown and asks the visitor to confirm by email.
      await setEnabled(true);
      await page.goto('/');
      await emailField.fill(`e2e-${Date.now()}@example.com`);
      await footer.getByRole('button', { name: 'Anmelden' }).click();
      await expect(footer.getByRole('status')).toContainText(
        'Bitte bestätigen Sie die Anmeldung'
      );

      // A confirmation link that does not exist is refused.
      await page.goto(`/newsletter/confirm/${'x'.repeat(32)}`);
      await page.getByRole('button', { name: 'Anmeldung bestätigen' }).click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText(
        'Dieser Link ist nicht mehr gültig'
      );

      // The form fits on a phone.
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto('/');
      await expect(emailField).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    } finally {
      // Back to the default.
      await setEnabled(false);
    }
  });

  test('dashboard switch turns the newsletter on and off', async ({ page }) => {
    const token = await loginAsSuperAdmin(page);
    await switchTo(page, token, false);
    const status = async () =>
      (await (await page.request.get('/api/newsletter/status')).json()).enabled;

    try {
      await page.goto('/dashboard/newsletter');
      const toggle = page.getByRole('checkbox', {
        name: /Newsletter auf der Website/,
      });
      await expect(toggle).not.toBeChecked();
      await expect(
        page.getByText('Newsletter auf der Website: Aus')
      ).toBeVisible();

      await toggle.click();
      await expect(
        page.getByText('Newsletter auf der Website: An')
      ).toBeVisible();
      expect(await status()).toBe(true);

      // The footer form appears at once, without a redeploy.
      await page.goto('/');
      await expect(
        page
          .getByRole('contentinfo')
          .getByRole('textbox', { name: /Newsletter/ })
      ).toBeVisible();

      await page.goto('/dashboard/newsletter');
      await toggle.click();
      await expect(
        page.getByText('Newsletter auf der Website: Aus')
      ).toBeVisible();
      expect(await status()).toBe(false);
    } finally {
      await switchTo(page, token, false);
    }
  });

  test('subscriber: sign up -> confirm -> listed -> unsubscribe', async ({
    page,
    browser,
  }) => {
    const token = await loginAsSuperAdmin(page);
    const email = `e2e-journey-${Date.now()}@example.com`;
    // The visitor uses a fresh browser without the admin login.
    const visitor = await browser.newPage();

    try {
      await switchTo(page, token, true);

      // 1. Sign up in the footer.
      await visitor.goto('/');
      const footer = visitor.getByRole('contentinfo');
      await footer.getByRole('textbox', { name: /Newsletter/ }).fill(email);
      await footer.getByRole('button', { name: 'Anmelden' }).click();
      await expect(footer.getByRole('status')).toContainText(
        'Bitte bestätigen Sie die Anmeldung'
      );
      const subscriberToken = await tokenFor(email);

      // Not confirmed yet.
      await page.goto('/dashboard/subscribers');
      await page.getByRole('searchbox').fill(email);
      const row = page.getByRole('row', { name: new RegExp(email) });
      await expect(row).toContainText('unbestätigt');

      // 2. Confirm with the link from the email.
      await visitor.goto(`/newsletter/confirm/${subscriberToken}`);
      await visitor
        .getByRole('button', { name: 'Anmeldung bestätigen' })
        .click();
      await expect(visitor.getByRole('main').getByRole('status')).toContainText(
        'Ihre Anmeldung ist bestätigt'
      );

      // 3. Listed as confirmed in the dashboard.
      await page.reload();
      await page.getByRole('searchbox').fill(email);
      await expect(row).toContainText('bestätigt');
      await expect(row).not.toContainText('unbestätigt');

      // 4. Unsubscribe with the link from a newsletter: the address is gone.
      await visitor.goto(`/newsletter/unsubscribe/${subscriberToken}`);
      await visitor.getByRole('button', { name: 'Abmelden' }).click();
      await expect(visitor.getByRole('main').getByRole('status')).toContainText(
        'Ihre E-Mail-Adresse wurde gelöscht'
      );
      await page.reload();
      await page.getByRole('searchbox').fill(email);
      await expect(row).toHaveCount(0);
      expect(
        await prisma.subscriber.findUnique({ where: { email } })
      ).toBeNull();
    } finally {
      await visitor.close();
      await switchTo(page, token, false);
    }
  });

  test('super admin deletes a subscriber in the dashboard', async ({
    page,
  }) => {
    const token = await loginAsSuperAdmin(page);
    const email = `e2e-delete-${Date.now()}@example.com`;

    try {
      await switchTo(page, token, true);
      const res = await page.request.post('/api/newsletter/subscribe', {
        data: { email },
      });
      expect(res.status()).toBe(200);

      await page.goto('/dashboard/subscribers');
      await page.getByRole('searchbox').fill(email);
      const row = page.getByRole('row', { name: new RegExp(email) });
      await expect(row).toBeVisible();

      page.once('dialog', (dialog) => dialog.accept());
      await row.getByRole('button', { name: 'löschen' }).click();
      await expect(row).toHaveCount(0);
      expect(
        await prisma.subscriber.findUnique({ where: { email } })
      ).toBeNull();
    } finally {
      await switchTo(page, token, false);
    }
  });

  test('sending is refused while the newsletter is switched off', async ({
    page,
  }) => {
    const token = await loginAsSuperAdmin(page);
    const subject = `E2E Aus ${Date.now()}`;
    await switchTo(page, token, false);
    const created = await page.request.post('/api/newsletters', {
      data: { subject, content: [{ type: 'paragraph' }], html: '<p>x</p>' },
      headers: { Authorization: `Bearer ${token}` },
    });
    const { id } = await created.json();

    try {
      await page.goto('/dashboard/newsletter');
      const row = page.getByRole('row', { name: new RegExp(subject) });
      await expect(row).toContainText('Entwurf');
      page.once('dialog', (dialog) => dialog.accept());
      await row.getByRole('button', { name: 'senden' }).click();
      await expect(
        page.getByText('Bitte schalten Sie den Newsletter zuerst ein.')
      ).toBeVisible();
      // Nothing was locked: still a draft that can be edited.
      await expect(row).toContainText('Entwurf');
      await expect(
        row.getByRole('button', { name: 'bearbeiten' })
      ).toBeVisible();
    } finally {
      await page.request.delete(`/api/newsletters/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  });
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

  test('a sent newsletter is locked and can be copied', async ({ page }) => {
    const token = await loginAsSuperAdmin(page);
    const subject = `E2E Gesendet ${Date.now()}`;
    const created = await page.request.post('/api/newsletters', {
      data: {
        subject,
        content: [{ type: 'paragraph', content: 'Gesendet' }],
        html: '<p>Gesendet</p>',
      },
      headers: { Authorization: `Bearer ${token}` },
    });
    const { id } = await created.json();
    // Sending needs a mail server, which CI does not have: mark it as sent
    // the way a finished send leaves it.
    await prisma.newsletter.update({
      where: { id },
      data: {
        sendStartedAt: new Date(),
        sentAt: new Date(),
        recipientCount: 3,
      },
    });

    await page.goto('/dashboard/newsletter');
    const row = page.getByRole('row', { name: new RegExp(`${subject} `) });
    // No delivery rows here, so nothing counts as sent.
    await expect(row).toContainText(/gesendet am .*: 0 von 3/);
    await expect(row.getByRole('button', { name: 'bearbeiten' })).toHaveCount(
      0
    );
    await expect(row.getByRole('button', { name: 'senden' })).toHaveCount(0);

    // Opening the edit page directly sends you back.
    await page.goto(`/dashboard/newsletter/${id}`);
    await expect(page).toHaveURL(/\/dashboard\/newsletter$/);

    // Copy: a new draft with the same content opens in the editor.
    await page
      .getByRole('row', { name: new RegExp(`${subject} `) })
      .getByRole('button', { name: 'kopieren' })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/newsletter\/\d+$/);
    await expect(page.getByRole('textbox', { name: 'Titel' })).toHaveValue(
      `${subject} (Kopie)`
    );
    await expect(page.locator('.bn-editor')).toContainText('Gesendet');

    const copyId = Number(page.url().split('/').pop());
    for (const newsletterId of [id, copyId]) {
      await page.request.delete(`/api/newsletters/${newsletterId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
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
