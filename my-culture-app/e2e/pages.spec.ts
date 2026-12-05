import { test, expect } from '@playwright/test';

const publicPages = [
  { path: '/', heading: /Stärkung der Kultur/ },
  { path: '/organizations', heading: null },
  { path: '/join-us', heading: null },
  { path: '/impressum', heading: /Impressum/ },
  { path: '/datenschutz', heading: /Datenschutzerklärung/ },
];

test.describe('Public pages', () => {
  for (const { path, heading } of publicPages) {
    test(`${path} renders with header and footer, without page errors`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));

      await page.goto(path);

      await expect(page.locator('nav').first()).toBeVisible();
      // The site footer (contentinfo); organisation cards have their own <footer>.
      await expect(page.getByRole('contentinfo')).toBeVisible();
      if (heading) {
        await expect(
          page.getByRole('heading', { level: 1 }).first()
        ).toHaveText(heading);
      }
      expect(errors).toEqual([]);
    });
  }
});

test('footer links lead to Impressum and Datenschutz', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('link', { name: 'Impressum' }).click();
  await expect(page).toHaveURL(/\/impressum$/);
  await expect(
    page.getByText('Vereinsregister 22292 (Amtsgericht Stendal)')
  ).toBeVisible();
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Datenschutzerklärung' })
    .click();
  await expect(page).toHaveURL(/\/datenschutz$/);
  await expect(
    page.getByRole('heading', { name: 'Hinweis zur verantwortlichen Stelle' })
  ).toBeVisible();

  await footer.getByRole('link', { name: 'Datenschutz', exact: true }).click();
  await expect(page).toHaveURL(/\/datenschutz$/);
});

test('no page is wider than the screen', async ({ page }) => {
  const checkAll = async (label: string) => {
    for (const { path } of publicPages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const { scrollWidth, clientWidth, culprits } = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        // Name the elements that stick out, so a failure says what to fix.
        const culprits = [...document.querySelectorAll('body *')]
          .filter((el) => {
            if (el.closest('.drawer-side')) return false;
            // Skip elements inside a clipping box; they cannot widen the page.
            for (let p = el.parentElement; p; p = p.parentElement) {
              if (/hidden|clip/.test(getComputedStyle(p).overflowX))
                return false;
            }
            const rect = el.getBoundingClientRect();
            // The box itself sticks out, or its text spills out of it.
            return (
              rect.width > 0 &&
              (rect.right > width + 1 || el.scrollWidth > el.clientWidth + 1)
            );
          })
          .slice(-3)
          .map(
            (el) =>
              `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.textContent ?? '').trim().slice(0, 30)}"`
          );
        return {
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: width,
          culprits,
        };
      });
      expect(
        scrollWidth,
        `${path} (${label}): ${culprits.join(', ')}`
      ).toBeLessThanOrEqual(clientWidth);
    }
  };
  await checkAll('project viewport');
  // Smallest common phone width: long German words must still fit.
  await page.setViewportSize({ width: 320, height: 568 });
  await checkAll('320px');
});

test('old /privacy link redirects to /datenschutz', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page).toHaveURL(/\/datenschutz$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' })
  ).toBeVisible();
});

test('unknown addresses show the 404 page with a way back', async ({
  page,
}) => {
  const response = await page.goto('/diese-seite-gibt-es-nicht');
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Seite nicht gefunden' })
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'info@culture-academy.org' })
  ).toBeVisible();

  await page.getByRole('link', { name: 'Zur Startseite' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('an unknown certificate link shows the 404 page', async ({ page }) => {
  const response = await page.goto('/certificates/unknown-code');
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Seite nicht gefunden' })
  ).toBeVisible();
});

test('every response carries the security headers', async ({ request }) => {
  for (const path of ['/', '/api/health']) {
    const headers = (await request.get(path)).headers();
    expect(headers['content-security-policy'], path).toContain(
      "frame-ancestors 'none'"
    );
    expect(headers['x-frame-options'], path).toBe('DENY');
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['referrer-policy'], path).toBe(
      'strict-origin-when-cross-origin'
    );
    expect(headers['strict-transport-security'], path).toContain('max-age=');
    expect(headers['x-powered-by'], path).toBeUndefined();
  }
});

test('favicon and touch icon are served', async ({ request }) => {
  for (const path of ['/logo/favicon.ico', '/logo/apple-touch-icon.png']) {
    expect((await request.get(path)).status()).toBe(200);
  }
});

test.describe('Dashboard', () => {
  test('redirects to the start page when not logged in', async ({ page }) => {
    await page.goto('/dashboard/home');
    await page.waitForURL('/');
    await expect(page).toHaveURL('/');
  });
});

test.describe('API', () => {
  test('health check reports the database as connected', async ({
    request,
  }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);
    expect((await response.json()).data.database).toBe('connected');
  });

  test('protected API routes refuse requests without a token', async ({
    request,
  }) => {
    const response = await request.get('/api/auth/me');
    expect(response.status()).toBe(401);
  });
});
