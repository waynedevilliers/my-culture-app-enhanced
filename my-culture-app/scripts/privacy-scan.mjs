// Privacy scan: records what the site stores in the browser and which outside
// servers it contacts, on every public page.
// Usage (site running): npm run privacy-scan -- http://localhost:3300
// Writes docs/reviews/privacy/result.json (gitignored). It only loads pages
// and switches the language once. It never submits a form, never logs in and
// never sends an email.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const baseUrl = process.argv[2];
if (!baseUrl) {
  console.error(
    'Give the base URL, for example: npm run privacy-scan -- http://localhost:3300'
  );
  process.exit(1);
}
const origin = new URL(baseUrl).origin;
const outDir = join(process.cwd(), 'docs/reviews/privacy');

const STATIC_PATHS = [
  '/',
  '/organizations',
  '/join-us',
  '/impressum',
  '/datenschutz',
];

// One organisation detail page, if any organisation is published.
async function routePaths() {
  const paths = [...STATIC_PATHS];
  try {
    const response = await fetch(`${origin}/api/organizations/published`);
    const organizations = response.ok ? await response.json() : [];
    if (organizations[0]?.id)
      paths.push(`/organization/${organizations[0].id}`);
  } catch {
    // No organisation page then; the report lists the pages scanned.
  }
  return paths;
}

async function storage(page) {
  return page.evaluate(() => ({
    localStorage: Object.keys(window.localStorage),
    sessionStorage: Object.keys(window.sessionStorage),
  }));
}

function cookieList(cookies) {
  return cookies.map((c) => ({
    name: c.name,
    domain: c.domain,
    expires:
      c.expires === -1 ? 'session' : new Date(c.expires * 1000).toISOString(),
  }));
}

// Footer links every page needs, looked up by their link text.
const legalLinks = [
  { id: 'impressum', text: /impressum|imprint/i },
  { id: 'datenschutz', text: /datenschutz|privacy/i },
];

async function footerCheck(context) {
  const page = await context.newPage();
  await page.goto(origin, { waitUntil: 'load' });
  const footer = page.locator('footer');
  const result = {};
  for (const link of legalLinks) {
    const anchor = footer.getByRole('link', { name: link.text }).first();
    if ((await anchor.count()) === 0) {
      result[link.id] = { present: false, reachable: false };
      continue;
    }
    const href = await anchor.getAttribute('href');
    const response = await page.request.get(new URL(href, origin).toString());
    result[link.id] = {
      present: true,
      href,
      status: response.status(),
      reachable: response.ok(),
    };
  }
  await page.close();
  return result;
}

async function main() {
  try {
    // fetch resolves on 4xx and 5xx too, so an error page must fail here as well.
    const response = await fetch(origin, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch {
    console.error(
      `Not reachable: ${origin}. Build and start the site first (npm run build, npm start -- -p 3300).`
    );
    process.exit(1);
  }
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  const pages = [];
  let footer;
  try {
    for (const path of await routePaths()) {
      // A fresh context per page, so each page starts with no cookies or storage.
      const context = await browser.newContext();
      const page = await context.newPage();
      const external = { onLoad: [], afterLanguageSwitch: [] };
      let phase = 'onLoad';
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.protocol.startsWith('http') && url.origin !== origin) {
          external[phase].push({
            url: request.url(),
            type: request.resourceType(),
          });
        }
      });
      const url = `${origin}${path}`;
      const response = await page.goto(url, { waitUntil: 'networkidle' });
      // An error page would be recorded as a clean scan, so stop instead.
      if (!response?.ok()) {
        throw new Error(
          `Could not load ${url} (status ${response?.status() ?? 'unknown'})`
        );
      }
      const before = {
        cookies: cookieList(await context.cookies()),
        ...(await storage(page)),
      };

      // The language switch stores the choice in the browser. Record it.
      phase = 'afterLanguageSwitch';
      const switcher = page
        .locator('header')
        .getByRole('button', { name: /^(EN|DE)$/ })
        .first();
      let languageSwitched = false;
      if ((await switcher.count()) > 0 && (await switcher.isVisible())) {
        await switcher.click();
        await page
          .waitForLoadState('networkidle', { timeout: 5000 })
          .catch(() => {});
        languageSwitched = true;
      }
      const after = {
        cookies: cookieList(await context.cookies()),
        ...(await storage(page)),
      };

      pages.push({
        page: url,
        languageSwitched,
        before,
        after,
        externalRequests: external,
      });
      await context.close();
    }
    const context = await browser.newContext();
    footer = await footerCheck(context);
    await context.close();
  } finally {
    await browser.close();
  }

  const result = {
    generatedAt: new Date().toISOString(),
    baseUrl: origin,
    pages,
    footerLinks: footer,
  };
  await writeFile(
    join(outDir, 'result.json'),
    JSON.stringify(result, null, 2) + '\n'
  );

  const cookieNames = new Set(
    pages.flatMap((p) =>
      [...p.before.cookies, ...p.after.cookies].map((c) => c.name)
    )
  );
  const storageKeys = new Set(
    pages.flatMap((p) => [
      ...p.before.localStorage,
      ...p.after.localStorage,
      ...p.before.sessionStorage,
      ...p.after.sessionStorage,
    ])
  );
  const count = (key) =>
    pages.reduce((sum, p) => sum + p.externalRequests[key].length, 0);
  console.log(`Wrote docs/reviews/privacy/result.json: ${pages.length} pages.`);
  console.log(
    `Cookies: ${[...cookieNames].join(', ') || 'none'}. ` +
      `Storage keys: ${[...storageKeys].join(', ') || 'none'}. ` +
      `External requests on load: ${count('onLoad')}. ` +
      `After the language switch: ${count('afterLanguageSwitch')}.`
  );
  console.log(
    'Footer: ' +
      Object.entries(footer)
        .map(
          ([id, r]) =>
            `${id} ${r.present ? (r.reachable ? 'ok' : `status ${r.status}`) : 'missing'}`
        )
        .join(', ')
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
