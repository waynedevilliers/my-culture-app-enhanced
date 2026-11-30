import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Found by the mobile-view review: refused applications showed the server's
// English text in a toast and marked no field. Now each refused field shows
// its own German text, is marked for screen readers, and nothing is saved.
test('Join us marks each refused field in German', async ({ page }) => {
  await page.goto('/join-us');
  await page.fill('input[name="organizationName"]', 'E2E Fehlerprüfung');
  await page.selectOption('select[name="organizationType"]', { index: 1 });
  // Both pass the browser's own check but not the server's rules.
  await page.fill('textarea[name="description"]', 'kurz');
  await page.fill('input[name="street"]', 'Kulturstraße 12');
  await page.fill('input[name="postalCode"]', '!');
  await page.fill('input[name="city"]', 'Berlin');

  const refused = page.waitForResponse((r) =>
    r.url().endsWith('/api/organizations/apply')
  );
  await page.getByRole('button', { name: 'Antrag einreichen' }).click();
  expect((await refused).status()).toBe(400);

  const description = page.locator('textarea[name="description"]');
  await expect(description).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#description-error')).toHaveText(
    'Bitte beschreiben Sie Ihre Organisation (mindestens 10 Zeichen).'
  );
  await expect(page.locator('#postalCode-error')).toHaveText(
    'Bitte geben Sie eine gültige Postleitzahl an (3 bis 10 Zeichen).'
  );
  await expect(
    page.getByText('Bitte prüfen Sie die markierten Felder.')
  ).toBeVisible();
  // The first refused field gets the focus.
  await expect(description).toBeFocused();
  // Error texts are readable (contrast) and correctly linked to their
  // fields. Wait for the form's fade-in, or contrast is measured mid-fade.
  await expect(page.locator('main form').locator('xpath=..')).toHaveCSS(
    'opacity',
    '1'
  );
  const axe = await new AxeBuilder({ page })
    .include('main form [id$="-error"]')
    .include('main form [aria-invalid="true"]')
    .withRules(['color-contrast', 'aria-valid-attr-value'])
    .analyze();
  expect(axe.violations).toEqual([]);

  // Editing a field clears its mark.
  await description.fill('Ein Verein für Musik und Theater.');
  await expect(description).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#description-error')).toHaveCount(0);
});

test('the start page appears at once with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const heading = page.locator('h1').first();
  await expect(heading).toBeVisible();
  // Without the fade the heading is fully shown right away.
  expect(await heading.evaluate((el) => getComputedStyle(el).opacity)).toBe(
    '1'
  );
});
