# My Culture App

Platform of Culture Academy e. V. (grow) for cultural organisations: public organisation pages, a Join us application, and certificates that organisations issue to their members through private, revocable links.

**Owner:** Culture Academy e. V. **Status:** built and running on Vercel in coming-soon mode; not launched yet. Open decisions before launch: [`HANDOVER.md`](my-culture-app/docs/HANDOVER.md). There is no licence yet, so all rights are reserved by the owner.

**Stack:** Next.js 16 (pages and API in one project), React 19, Prisma 6 with PostgreSQL, Tailwind 3 with DaisyUI 4, German and English (react-i18next). Tests: Vitest and Playwright with axe.

## Repository layout

| Folder | What it is |
| --- | --- |
| [`my-culture-app/`](my-culture-app/) | **The app.** This is what runs in production. |
| [`.github/`](.github/) | CI workflow and Dependabot settings, described in [`GITHUB.md`](my-culture-app/docs/GITHUB.md). |

The previous Express backend and Vite frontend used to be in `legacy/`. They are kept in the git history under the tag [`legacy-final`](../../tree/legacy-final/legacy).

## Documentation

- [`my-culture-app/docs/HANDOVER.md`](my-culture-app/docs/HANDOVER.md): what is open, what the owner decides, moving to the owner's server
- [`my-culture-app/docs/FEATURES.md`](my-culture-app/docs/FEATURES.md): what the app does, page by page, in plain words
- [`my-culture-app/README.md`](my-culture-app/README.md): setup, login and roles, email, errors and logs, deployment, tests
- [`my-culture-app/docs/GITHUB.md`](my-culture-app/docs/GITHUB.md): CI, branch protection, Dependabot, private repository, making a copy
- [`my-culture-app/docs/`](my-culture-app/docs/): screenshots and notes for each change, one folder per topic

## Quick start

Requirements: Node.js 22 (see [`my-culture-app/.nvmrc`](my-culture-app/.nvmrc)) and a running PostgreSQL database.

```bash
cd my-culture-app
npm ci
cp .env.example .env.local   # then fill in DATABASE_URL and JWT_SECRET
npm run db:push              # create the tables
SEED_ADMIN_PASSWORD='...' npm run prisma:seed   # super admin and sample data
npm run seed:demo            # optional: 6 demo organisations with certificates
npm run dev                  # http://localhost:3000
```

## Production

- App: https://my-culture-app.vercel.app (Vercel project `my-culture-app`, root directory `my-culture-app`, Neon PostgreSQL, Vercel Blob for images)
- Pull requests get a preview deployment; `main` deploys to production.
- **Coming-soon mode is on:** production shows only a holding page (plus Impressum and Datenschutz) until launch. The full site runs locally and on previews.
- **The newsletter is switched off** until email works and the Datenschutzerklärung covers it. A super admin turns it on in Dashboard > Newsletter; no redeploy needed.

## Self-hosting

The app runs on any server with Node.js 22, PostgreSQL and an SMTP account; nothing in it needs Vercel except image uploads. In production, uploads need Vercel Blob (`BLOB_READ_WRITE_TOKEN`) and are refused without it. On another server this needs a small code change in `my-culture-app/src/lib/storage.ts`, for example to store images on the server's disk or in S3-compatible storage. Details: [`HANDOVER.md`](my-culture-app/docs/HANDOVER.md#moving-to-your-own-server).

## Contributing

Work on a feature branch, open a pull request against `main`, and use Conventional Commits (`feat:`, `fix:`, `docs:` …). CI (lint and types, unit tests, audit, end-to-end tests) must pass before merging.
