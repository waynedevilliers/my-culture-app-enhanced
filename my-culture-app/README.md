# My Culture App (Next.js)

The replacement for `my-culture-backend` (Express) and `my-culture-frontend`
(Vite + React): one Next.js 16 project with pages and API together. The old
projects are no longer in the repository; the last version with them is the
tag `legacy-final` (folder `legacy/`). Nothing here depends on them.

What every page and dashboard screen does, in plain words:
[`docs/FEATURES.md`](docs/FEATURES.md). Open decisions and moving to your
own server: [`docs/HANDOVER.md`](docs/HANDOVER.md).

## Current state

- Production runs in **coming-soon mode** (see "Coming-soon mode"): only the
  holding page, Impressum and Datenschutz are public.
- The **newsletter is switched off** on production and stays off until email
  works and the Datenschutzerklärung has a newsletter section. To turn it
  on: Dashboard > Newsletter > switch (super admin). No redeploy needed.
- **Email** is configured but the SMTP login is refused, so no email goes
  out yet. Set-password and certificate links can be copied from the
  dashboard instead. Newsletter confirmation and sending need working SMTP.

## Status

| Area | State |
| --- | --- |
| Database schema (Prisma, PostgreSQL) | Done: `prisma/schema.prisma` |
| Admin login (`POST /api/auth/login`), current admin (`GET /api/auth/me`) | Done |
| Health check (`GET /api/health`) | Done |
| All pages and the dashboard (moved from `my-culture-frontend`) | Done; since then changed on purpose: sticky navbar, Impressum and Datenschutz pages, mobile overflow fixes |
| Organisations: public list and detail, Join us applications, dashboard list/create/edit/delete, applications approve/reject | Done |
| Image upload (`POST /api/file/upload`): Vercel Blob in production, `public/uploads` locally | Done |
| Users (`/api/users`): list (scoped for organisation admins), super admin edit and delete, own profile and password (`/api/users/update`) | Done |
| Events, locations, categories | Hidden for now (not needed yet): pages, menu entry and the profile's "Events you may like" removed. Their tables were removed from the schema; the old code is in the tag `legacy-final` (`legacy/my-culture-frontend`). The "Kalendar" page stays a placeholder. |
| Certificates (`/api/certificates`): create, list, private links, send, revoke; recipient page `/certificates/<code>` | Done |
| Newsletter: on/off switch, footer sign-up with double opt-in, confirm and unsubscribe pages, dashboard newsletters (list, create, edit, delete) and subscribers (super admins only) | Done; **switched off** on production for now |
| Newsletter sending: test email, batches with progress, resume, one-click unsubscribe | Done (needs working SMTP); switched off with the newsletter |

The pages were moved without changing markup, classes or CSS: Tailwind 3 +
DaisyUI 4 with the same `myCulture` theme. At the time of the move, old and
new were compared with full-page screenshots at 1440x900 and 375x667 on 9
pages, and no pixel differed. Later design changes are documented with
screenshots in `docs/`.

## Who can log in

Only admins and super admins. There is no public sign-up: visitors browse
organisations, apply through "Join us" and open certificates through their
private link, without an account. Any other account gets the same "Invalid
email or password" answer as a wrong password.

| Role | Can |
| --- | --- |
| Super admin (`SUPER_ADMIN`, grow) | Everything: all organisations (also those without an admin of their own) and their certificates, applications, users and roles |
| Organisation admin (`ADMIN`) | Only their own organisation (`User.organizationId`): edit it except name and publication, its certificates, see its users, change their own profile and password |

Roles and the organisation are read from the database on every request, not
from the login token, so a change takes effect immediately. A super admin
cannot remove their own super admin role or delete their own account.

## How login works

1. `POST /api/auth/login` with `{ "email", "password" }` returns a token
   (valid 7 days).
2. The client sends it as `Authorization: Bearer <token>`.
3. `src/proxy.ts` checks the token, then loads the account from the
   database (`src/lib/session.ts`): role and email always come from there,
   so a demoted or deleted user loses access at once. A token whose
   `tokenVersion` no longer matches the account is refused; changing a
   password (profile or set-password link) raises it, which ends every
   other session (the profile gets a fresh token). The proxy checks the role
   for every protected `/api` route (`PROTECTED_ROUTES`), removes any
   `x-user-*` headers a client sent, and passes the user to the route
   handler as `x-user-id`, `x-user-email` and `x-user-role`.
4. Route handlers read them with `extractUserFromHeaders` from `src/lib/api.ts`.
5. `POST /api/auth/logout` raises `tokenVersion` too, so logging out ends
   every session of the account, also a copied token. The browser deletes
   its token either way. If that request fails (offline, server error), a
   message says so and points to the password change, which also ends every
   session; until then a copied token stays valid until it expires.

`JWT_SECRET` has no default: without it (or if it is shorter than 32
characters) no token can be signed or verified.

## Organisations and Join us

- **Join us** (`POST /api/organizations/apply`, public) saves the application as
  `pending` and unpublished. Submitting sends no email; the decision is
  emailed to the organisation (see FEATURES, "Emails the app sends").
- A **super admin** approves (the organisation is published) or rejects it in
  Dashboard > Applications. Admins without the super admin role cannot.
  Approving creates a login only when the application names an admin (see
  "Organisation admins").
- Organisations an admin creates in the dashboard are approved directly and
  can be published with the toggle in the list.
- Public routes only return approved and published organisations, and only
  their public fields (no applicant details).

## Organisation admins

- An organisation does not need its own admin. Without one, grow (super
  admin) manages it.
- With one ("Join us" checkbox, or later via Dashboard > Organisations >
  Admin), approving creates an `ADMIN` account limited to that organisation.
  A previous admin of the organisation loses access.
- The admin gets a one-time link to set their password (valid 48 hours;
  only a hash is stored). It is emailed when SMTP is set up; otherwise the
  super admin sees the link with a copy button and passes it on.
- An email that belongs to a super admin or to the admin of another
  organisation is refused before anything is approved.

## Email

SMTP, same settings as Salon77: `EMAIL_HOST`, `EMAIL_PORT` (default 587),
`EMAIL_SECURE` (`true` for port 465), `EMAIL_USER`, `EMAIL_PASS`,
`EMAIL_FROM`. Without `EMAIL_HOST` and `EMAIL_FROM` nothing is sent and the
app keeps working. `APP_URL` (for example `https://grow.example`) is used in
links; without it, the address of the request is used. Values from users are
escaped in every email, and failures are logged without addresses.

## Access rules for API routes

`src/proxy.ts` verifies the token on every `/api` request, loads the account
from the database (role and email come from there, see "How login works")
and passes the user to the route handler. Routes that only admins use are listed in
`PROTECTED_ROUTES`; routes that mix public and admin methods (such as
`/api/organizations`) check the role in the handler with `requireRole` from
`src/lib/authz.ts`. Every handler that changes data calls `requireRole` first.

## Errors: what users see, what developers get

**Users** never see the API's English `message`. Dashboard screens turn a
failed request into a translated text with `apiErrorMessage`
(`src/lib/api-error-message.ts`): a screen's own text for a known refusal
(for example `admin_email_taken`, `already_decided` or a 409 for an email
that is already used), "check your entries" for invalid fields, general
texts for no connection, an expired login (401), no permission (403) and
too many attempts (429), otherwise the screen's own fallback. For server
errors the fallback ends with "(Fehler-Nr. 4f2a9c1b)".

- Unknown addresses and `notFound()` (for example an unknown certificate
  link) show the 404 page `src/app/not-found.tsx`; a page that fails while
  rendering shows `src/app/error.tsx` with "Erneut versuchen" and the error
  code. Both: grow logo, way back to the start page, contact email
  (`src/views/ErrorNotice.jsx`). `src/app/global-error.tsx` is the last
  resort when even the layout fails.
- When the organisations cannot be loaded, the organisations page and the
  start page say so and offer "Erneut versuchen", instead of looking empty.

**Developers** find each error as one JSON line in the server log (Vercel:
Logs; self-hosted: the process output):

- API errors (`logServerError` in `src/lib/route-errors.ts`): `context`
  (what failed, for example `Create certificate`), `reference`, `message`
  and `stack`. The reference is the "Fehler-Nr." the user saw, so search the
  log for it.
- Page errors (`src/instrumentation.ts`): method, route pattern
  (`/certificates/[code]`, never the real address, which can hold a private
  code), `digest` (the "Fehlercode" on the error page), message and stack.
- No names, email addresses, tokens or request bodies are logged.

Not set up: an error-tracking service with alerts (for example Sentry) and
reports of errors that only happen in the browser. Logs on Vercel's free
plan are kept for a short time only.

## Coming-soon mode

Before launch, production shows nothing but a holding page. With
`COMING_SOON=true` (set in Vercel for **Production only**):

- every page is answered with the holding page `/coming-soon` (grow logo,
  a short note, the contact email, links to Impressum and Datenschutz); the
  address stays the same and no site content is sent
- `/impressum` and `/datenschutz` stay reachable
- the API answers 503, so no data can be read and no form sent
- `robots.txt` disallows everything and every response carries
  `X-Robots-Tag: noindex, nofollow`

The site is used on preview deployments (behind Vercel's login) and
locally, where the variable is unset. Because `APP_URL` is set for
Production only, links created on a preview (certificates, set password)
point to that preview. To launch, remove the variable in Vercel and
redeploy; without it, `/coming-soon` is a 404. Code: `src/lib/site-mode.ts`,
`src/proxy.ts`, `src/app/coming-soon/`, `src/app/robots.ts`.

## Security headers and rate limits

Every response carries security headers (`src/lib/security-headers.ts`,
set in `next.config.ts`): a Content-Security-Policy that forbids framing,
`<base>` and plugins and keeps forms on this site, `X-Frame-Options`,
`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and HSTS.
`X-Powered-By` is off. A full script and image policy (nonces, Blob host)
is not set yet.

Rate limits (`src/lib/rate-limit.ts`, rate-limiter-flexible) answer 429 with
`Retry-After`:

| Endpoint | Limit |
| --- | --- |
| Login | 5 failed attempts per email and address, 30 per address, 20 per email from any address, per 15 minutes; a successful login clears the email counters |
| Password change (profile) | 5 per user per 15 minutes |
| Join us (`/api/organizations/apply`) | 10 applications per address per hour |
| Set password | 10 attempts per address per 15 minutes |
| Newsletter sign-up | 10 per address per hour |

Counters are stored in PostgreSQL (table `RateLimiterFlexible`), so they
hold across serverless instances and need nothing extra when self-hosted.
If the store fails, requests are allowed and the error is logged. The
address comes from `X-Forwarded-For`: behind a self-hosted reverse proxy,
the proxy must set that header itself. Locally, repeated e2e runs within an
hour can reach the Join us limit; clear the table to reset.

## Uploads

Images are checked by their content (PNG, JPEG or WebP, at most 10 MB), not by
the name or type the browser sends, and stored under a random name. In
production `BLOB_READ_WRITE_TOKEN` (Vercel Blob) is required; without it
uploads are refused instead of being written to the server's disk.

## Newsletter

**Currently switched off on production.** Keep it off until SMTP works and
the Datenschutzerklärung has a newsletter section.

- **On/off switch** (Dashboard > Newsletter, super admins only). **Off by
  default.** Off hides the footer form and refuses sign-ups and
  confirmations; unsubscribing keeps working, and subscribers and newsletters
  are kept. Stored in the database (`SiteSettings`), so it takes effect at
  once, without a redeploy.
- **Sign-up** (footer of every public page, `POST /api/newsletter/subscribe`):
  the address is stored unconfirmed and gets an email with a confirmation
  link (double opt-in). The answer is the same for new, unconfirmed and
  already confirmed addresses, so nobody can find out who subscribes. One
  confirmation email per address every 10 minutes, at most 10 sign-ups per
  address (IP) per hour, and a hidden honeypot field stops simple bots.
- **Confirm** (`/newsletter/confirm/<token>`) and **unsubscribe**
  (`/newsletter/unsubscribe/<token>`): the page has a button that sends the
  POST, so mail scanners that open links do not confirm or unsubscribe
  anyone. The token is 24 random bytes, never built from the id or the
  email. Links are valid 7 days; unconfirmed sign-ups are then deleted.
  Unsubscribing deletes the address.
- **Dashboard** (super admins only; organisation admins do not see the
  menu): newsletters are written in the editor and stored as editor blocks
  (for editing) and as sanitised HTML (for the email: no scripts, event
  handlers, iframes or `data:` URLs). Subscribers can be searched and
  deleted.
- **Test email** ("Test an mich"): the newsletter goes only to the logged-in
  super admin, subject marked `[Test]`. Works for drafts and while the
  newsletter is switched off.
- **Sending** ("senden"): needs the newsletter switched on and SMTP set up.
  Starting locks the newsletter and stores one delivery per confirmed
  subscriber (`NewsletterDelivery`, no copy of the address). The dashboard
  then sends batches of 10 and shows the progress; the page has to stay
  open. If it is closed or something fails, "weiter senden" carries on
  where it stopped. Each delivery is claimed before its email goes out, so
  two tabs never send the same email twice; a failed email is tried up to 3
  times. People who unsubscribe in the meantime are skipped.
- **Every newsletter email** has the unsubscribe link and the Impressum in
  the footer, a plain-text part, full links for images and pages, and
  `List-Unsubscribe` / `List-Unsubscribe-Post` headers (RFC 8058), so mail
  clients can unsubscribe with one click
  (`POST /api/newsletter/unsubscribe/<token>`).
- **After sending** the newsletter cannot be edited or sent again; the list
  shows when and to how many people. "kopieren" creates a new draft from it.
- **Limits**: the sending account's provider decides how many emails may go
  out per hour or day. With large lists, send in parts or use a provider
  for bulk email; the batches make it possible to pause and continue.
- The Datenschutzerklärung needs a newsletter section before launch; that
  text is for the owner to approve.

## Certificate design

Christian's LaTeX certificate rebuilt in HTML/CSS:
`src/components/certificate/CertificateDesign.tsx`. Fields: organisation and
logo, intro text, achievement, recipient, addition, one to three signatures;
German or English; colour presets green (default), blue, burgundy and grey.
Comparison with his PDF and examples: `docs/certificate-design/`. His
`.tex` is kept in `docs/certificate-latex/` for a later LaTeX engine.

## Certificates

- **Create** (Zertifikate > Neues Zertifikat): organisation (super admins
  choose one; organisation admins always issue for their own), language,
  colour, the texts, 1 to 3 signatures, issue date and the recipients (name;
  email optional). The preview shows the certificate as it will look.
  Organisations without a logo get the grow logo on their certificates.
- **Private links:** every recipient gets their own link
  `/certificates/<code>`, with 24 random bytes as the code. It is never built
  from ids, names or organisations, so links cannot be guessed or listed.
  Links do not expire. The page is not indexed by search engines and offers
  "Drucken oder als PDF speichern" (one A4 landscape page).
- **Send:** emails each recipient their link in the certificate's language
  (recipients not sent yet; single recipients can be sent again). Recipients
  without an email, and every recipient when SMTP is not set up, get their
  link from the admin: the dashboard shows the links to copy.
- **Revoke:** "Deaktivieren" turns one recipient's link off at once; it can
  be turned on again. Deleting a certificate turns off all its links.
- **Scope:** organisation admins only see and change their organisation's
  certificates; others answer 404. Created, sent, revoked, deleted and
  viewed certificates are logged as JSON, without names or email addresses.

## Deployment (Vercel)

Vercel's Build Command is `npm run build` (`scripts/build.mjs`):

- **Production** (`VERCEL_ENV=production`): `prisma db push` first, so the
  database schema matches the code, then `prisma generate` and `next build`.
- **Preview, CI and local builds:** only `prisma generate` and `next build`.
  Unmerged branches never change the database.

`DATABASE_URL` must be available at build time in the production
environment. When `DATABASE_URL_UNPOOLED` is set (Neon does this), the
schema push uses that direct connection; on other hosts `DATABASE_URL` is
used. Without `--accept-data-loss`, a schema
change that would delete data stops the build and the live version keeps
running; such a change needs a deliberate manual step.

Prisma also counts a new unique constraint as possible data loss, even on an
empty table. Check that the change is safe (for example that the table is
empty), then run once with the production `DATABASE_URL`:
`npx prisma db push --skip-generate --accept-data-loss`, and redeploy.

Environment variables on the Vercel project: `DATABASE_URL`, `JWT_SECRET`,
`BLOB_READ_WRITE_TOKEN` and `EMAIL_PASS` are stored as Sensitive (they cannot
be read back; take the database connection string from the Neon console when
a script needs it). `APP_URL` is set for production only, so previews use
their own address in links. `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE`,
`EMAIL_USER` and `EMAIL_FROM` complete the email setup.

## Setup

```bash
cd my-culture-app
npm ci
cp .env.example .env.local      # fill in DATABASE_URL and JWT_SECRET
npm run db:push                 # create the tables
SEED_ADMIN_PASSWORD='...' npm run prisma:seed   # optional sample data and super admin
npm run dev                     # http://localhost:3000
```

The seed can be run more than once without creating duplicates, and never
changes an existing admin's password.

### Demo content

To see the pages with content, `npm run seed:demo` adds six published
organisations with images (served from `public/demo/`), each with one
certificate. Running it again skips what is already there.
`npm run seed:demo -- --remove` deletes all of it again; remove it before
the site goes live. All names are fictional and all emails use the reserved
`.example` and `example.com` domains, so no real inbox is reached. Data and
screenshots: `src/lib/seed/demo.ts`, `docs/demo-content/`.

## Checks

CI (`.github/workflows/ci.yml`) runs these on every pull request and on
`main`; all must pass before merging.

```bash
npm run lint -- --max-warnings=0   # ESLint, no warnings allowed
npm run type-check                 # TypeScript
npm run format:check               # Prettier (npm run format to fix)
npm run knip                       # unused files, exports and packages
npm run test:coverage -- --run     # Vitest: API and UI tests, no database
npm run audit                      # no high or critical advisories
npm run e2e                        # Playwright, needs a database (below)
```

`npm run e2e` builds and starts the app, then runs `e2e/` in desktop and
mobile Chrome: public pages, dashboard protection, the real admin login and
axe accessibility checks. It needs `DATABASE_URL`, `JWT_SECRET` and
`SEED_ADMIN_PASSWORD`, and a database prepared with `npm run db:push` and
`npm run prisma:seed`. In CI a PostgreSQL service is used, with new random
secrets on every run.

## Layout

```
prisma/schema.prisma      database tables
prisma/seed.ts            sample data
src/proxy.ts              auth and role check for /api routes
src/app/                  routes: (site)/ public pages, dashboard/ admin pages, api/ route handlers
src/views/                page components moved from the old app (was src/pages)
src/components/ sections/ contexts/ hooks/ services/ utils/ i18n/
                          moved from the old app unchanged
src/lib/router.tsx        React Router API (Link, NavLink, useNavigate...) on top of
                          Next.js navigation, so moved components work unchanged
src/lib/                  auth, session, rate limits, API helpers, storage, email
src/lib/schemas/          Zod schemas for all API input
tests/                    API tests (Node)
src/tests/                UI tests moved from the old app (jsdom)
```

## Tests

`npm test` runs two Vitest projects: `api` (Node, `tests/`: every API
route, the proxy, rate limits, sending, seeds, error logging) and `ui`
(jsdom, `src/tests/`: components such as the error pages, load errors,
certificate design and newsletter sign-up). `npm run e2e` runs Playwright
with axe against a production build and a real database (`e2e/`).

### Removed UI tests

41 UI tests moved from `my-culture-frontend` never passed there either:
they tested behaviour the components did not have. They were skipped, and
were removed before the handover together with the helpers nothing in the
app used (`ErrorBoundary`, `UserFeedback`, `errorHandlingService`,
`useFormValidation`). Every test in the repository runs and must pass.

## Accessibility

The e2e tests check the public pages with axe (WCAG 2.2 AA). Colour
contrast is not checked yet: the brand orange and some grey text are below
the AA ratio in places, and changing them changes the design. That is a
decision for the owner; once made, remove `disableRules(['color-contrast'])`
in `e2e/accessibility.spec.ts`.

## Lint rules for moved code

Code moved unchanged from the old app (`src/components`, `src/views`,
`src/sections`, `src/contexts`, `src/hooks`, `src/services`, `src/utils`,
`src/routes`) has the React Compiler and hook-dependency rules turned off in
`eslint.config.mjs`, because changing those patterns can change behaviour.
Turn them back on for a file when it is reworked. New code is checked with
the full rule set.

## Known moderate advisories

`npm audit` reports moderate advisories in the BlockNote editor stack
(tiptap, uuid) and in `postcss-selector-parser` (through
`@tailwindcss/typography`, build time only). Fixing the BlockNote ones needs
BlockNote 0.57, a major upgrade for its own pull request. High and critical advisories
fail CI. `effect`, `deepmerge-ts` (Prisma CLI) and `playwright-core` are
pinned through `overrides` in `package.json`.

## Changes made while moving

- `CertificateList.jsx` used `CertificateEmailSender` without importing it,
  and `UserFeedback.jsx` used an icon that does not exist in react-icons 6;
  both crashed when shown.
- Super admins can open the dashboard (before, only `admin` could).
- BlockNote 0.21 to 0.24: 0.21 does not work with React 19, which Next.js 16
  needs. The editor looks the same.
- `react-leaflet` 4 to 5 for React 19.
- The unused sign-up function was removed from `UserContext`.
- `/test-join-us` (a leftover test page) was not moved.
- Unused components that no page rendered (gallery, images, subscriber
  list, event map and list, three landing sections) were not kept; they are
  in the tag `legacy-final` (`legacy/my-culture-frontend`).
- Fixed while adding CI: a third missing icon (`EmptyState`), and
  accessibility: labels for icon-only links and buttons, the menu toggle and
  the organisation type select; the mobile menu list holds only list items.
  Screenshots before and after are identical.

## Changes after the move

Deliberate changes since the pages were moved, newest first. Each UI change
has notes and screenshots in `docs/`.

| PR | Change | Docs |
| --- | --- | --- |
| (this PR) | Start page: fixed 64px under the navbar instead of a full-height hero, heading without "Kul-tur" hyphenation; review findings: login shows why it failed; logout ends the session on the server and says when that failed; login limit per email; newsletter list shows sent and failed emails; organisation page tells "not found" from "could not load"; made-up notification bell removed; hidden heading on the certificate page; no NUL-character 500s; no query values in error logs; startup warning without `APP_URL`; cache headers for `public/` | `docs/review-findings/`, `docs/hero-spacing/` |
| #70 | Handover notes (`docs/HANDOVER.md`) and a clearer root README | |
| #69 | Error and 404 pages; organisations list shows load errors; translated error messages in the dashboard; error reference and stack in the server log | `docs/error-handling/` |
| #68 | GitHub setup recorded before the repository goes private (`docs/GITHUB.md`) | |
| #67 | Handover cleanup: dependency updates, code tidy, unused tables (events, categories, blog, gallery) removed | |
| #58 | `legacy/` removed; kept in the tag `legacy-final` | |
| #57 | cross-spawn updated for a critical advisory | |
| #56 | Feature guide (`docs/FEATURES.md`); newsletter noted as switched off | |
| #55 | Newsletter sending: batches with progress, "Test an mich", resume, one-click unsubscribe; sent newsletters locked, "kopieren" makes a new draft | `docs/newsletter/` |
| #54 | End-to-end tests for the whole newsletter subscriber journey | |
| #53 | Field errors on Join us shown next to each field; larger tap areas in the footer | `docs/join-us-errors/` |
| #52 | One `h1` per page; icons instead of emojis in the footer headings | `docs/footer-icons/` |
| #51 | Dead code removed, dependencies tidied | |
| #50 | Related changes saved in one database transaction | |
| #49 | Stricter login counting and input length limits | |
| #48 | Role and account read from the database on every request; a password change ends other sessions | |
| #47 | Newsletter on/off switch in the dashboard, off by default | `docs/newsletter/` |
| #46 | Coming-soon mode for production | `docs/coming-soon/` |
| #45 | Newsletter sign-up in the footer with double opt-in; newsletters and subscribers in the dashboard | `docs/newsletter/` |
| #44 | Security headers and rate limits | |
| #43 | Pages fit 320px screens | `docs/overflow/` |
| #42 | Mobile check, privacy scan and Lighthouse configuration | |
| #41 | READMEs updated to the current setup | |
| #40 | `npm run seed:demo`: six demo organisations with images and certificates (see Setup) | `docs/demo-content/` |
| #39 | Old backend and frontend moved into `legacy/`; their Vercel projects disconnected from the repo | |
| #38 | No page is wider than the screen: heading spacing on the start page, hyphenation on Join us; an e2e test checks every public page | `docs/overflow/` |
| #37 | Sticky navbar: the big logo sits centred above the menu, and a small logo slides in on the left once it scrolls away | `docs/navbar/` |
| #36 | Official Impressum and Datenschutzerklärung of Culture Academy e. V.; both on the light page background; the old `/privacy` redirects (308) to `/datenschutz` | `docs/legal-pages/` |
| #35 | Impressum and Datenschutz split into two pages; favicon and touch icon made from the grow logo | `docs/legal-pages/` |

Open points: the Datenschutzerklärung still describes Usercentrics, a
contact form and eCommerce, and does not yet mention Vercel, Neon, Blob or
browser storage, and has no newsletter section yet, so it needs the
owner's review. Email needs working SMTP credentials.
