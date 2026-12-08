# Handover

What is done, what the owner (Culture Academy e. V.) still decides, and what
moving to your own server involves. As of December 2026.

## State

- The app is complete for organisations, Join us, certificates, the
  dashboard and the newsletter. What each page does:
  [`FEATURES.md`](FEATURES.md).
- It runs on Vercel at https://my-culture-app.vercel.app in **coming-soon
  mode**: only the holding page, Impressum and Datenschutz are public.
- CI checks every pull request (lint and types, unit tests, audit,
  end-to-end tests with accessibility checks). Settings and how to rebuild
  them: [`GITHUB.md`](GITHUB.md).

## Decisions before launch

| Topic | What is needed |
| --- | --- |
| Email | The SMTP login is refused, so no email goes out yet. Use an email provider that allows sending from apps (not a GMX mailbox) and put its settings in `EMAIL_*`. Until then, set-password and certificate links can be copied from the dashboard. |
| Datenschutzerklärung | Check it against the final setup (host, email provider, image storage) and add a newsletter section before the newsletter is switched on. |
| Newsletter | Switched off. A super admin turns it on in Dashboard > Newsletter once email works and the Datenschutzerklärung covers it. |
| Super admin password | Change the seed password after hand-over (Profile > password). Every other session of that account is logged out. |
| Demo content | If the demo organisations are in the production database, remove them before launch: `npm run seed:demo -- --remove` with the production `DATABASE_URL`. |
| Coming-soon mode | Remove `COMING_SOON` from the production environment and redeploy to launch. |
| Licence | There is none, so all rights are reserved. Add a `LICENSE` file if others may use the code. |
| Colour contrast | The brand orange and some grey text are below WCAG AA in places. Changing them is a design decision. |

## Placeholders and things not built

- Homepage and organisation page: the figures, programme and activity cards
  are fixed text; on the organisation page they are in English.
- Help page (empty), calendar, events, locations and categories (hidden;
  old code in the git tag `legacy-final`).
- No confirmation email when a Join us application is submitted.
- The chosen language is not kept after a reload (the site starts in
  German); the profile form's labels are German only.

## Moving to your own server

The app needs Node.js 22, PostgreSQL and an SMTP account. Steps:

1. **Database:** copy the data from Neon with `pg_dump` and `pg_restore`,
   or start empty with `npm run db:push`, then
   `SEED_ADMIN_EMAIL=… SEED_ADMIN_PASSWORD=… npm run prisma:seed` (password
   at least 12 characters). The seed also adds one sample organisation and
   one sample subscriber; delete them in the dashboard.
2. **Environment:** set the variables from `.env.example`: `DATABASE_URL`,
   `JWT_SECRET` (at least 32 characters), `APP_URL`, `EMAIL_*`. Without
   `APP_URL`, links in emails point to the address the server sees (often
   `localhost`); the server logs a warning at startup.
3. **Images:** in production, uploads only work with Vercel Blob
   (`BLOB_READ_WRITE_TOKEN`) and are refused without it. Either keep Vercel
   Blob, or change `src/lib/storage.ts` to store images on the server's disk
   (the code already does this in development, in `public/uploads`) or in
   S3-compatible storage. Images already uploaded have Vercel Blob addresses
   in the database and need to be copied and their addresses updated.
4. **Web server in front:** the app reads the visitor's address from
   `X-Forwarded-For` for its rate limits. The web server must replace that
   header with the real address, not add to what the visitor sent (nginx:
   `proxy_set_header X-Forwarded-For $remote_addr;`). Otherwise the limits
   per address can be dodged; the login limit per email still holds.
5. **Build and start:** `npm ci && npm run build && npm start`, behind a
   web server with HTTPS. Outside Vercel, the build does not change the
   database: run `npx prisma db push` yourself after a schema change.
6. **Logs:** errors are written to the server log as JSON lines with a
   short reference that users see on error pages. Keep the logs for a while
   and consider an error tracking service. Details: README, "Errors: what
   users see, what developers get".
7. **Vercel:** once the new server runs, remove the Vercel project and the
   Blob store, and move the domain.

## Good to know

- **Login tokens** are kept in the browser's localStorage. That is simple
  and works, but a cookie set by the server (httpOnly) would be safer
  against script injection. Worth changing when the login is reworked.
- **Database changes that may delete data** stop the production build on
  purpose. Check the schema change and confirm the loss is intended, back
  up the database (`pg_dump`, or a branch in Neon as a snapshot), then run
  `npx prisma db push --skip-generate --accept-data-loss` once with the
  production `DATABASE_URL` and redeploy (README, "Deployment").
- **Previews and production share one database** (the same `DATABASE_URL`
  in Vercel). Whatever is created, changed or deleted on a preview changes
  the real data. For testing, use a local database or give previews their
  own Neon branch.
- **Speed check:** `lighthouserc.json` runs at desktop speed (fast
  processor and network), so it passes. On a throttled phone the start
  page, Join us and the organisations list show their main content after
  3.5 to 4 seconds. The main causes are text that fades in only after the
  JavaScript has loaded, and the organisations list loading its data in
  the browser.
- **Major dependency updates** (Prisma 7, Tailwind 4 with DaisyUI 5,
  ESLint 10 and others) are not done yet; each needs its own pull request
  and testing. List: [`GITHUB.md`](GITHUB.md).
- **Vercel Hobby plan with a private repository:** only commits by the
  Vercel account owner deploy. Another person pushing needs a paid plan or
  their own Vercel project ([`GITHUB.md`](GITHUB.md)).
- **Review agents** for security, Datenschutz, phone view, performance and
  code review were used during development; they are not part of the
  repository.
