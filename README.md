# My Culture App

Platform of Culture Academy e. V. (grow) for cultural organisations: public organisation pages, a Join us application, and certificates that organisations issue to their members through private, revocable links.

## Repository layout

| Folder | What it is |
| --- | --- |
| [`my-culture-app/`](my-culture-app/) | **The app.** One Next.js project with pages and API together (Prisma + PostgreSQL). This is what runs in production. |
| (removed) | The previous Express backend and Vite frontend were in `legacy/`. They are kept in history: tag [`legacy-final`](../../tree/legacy-final/legacy). |

- **What the app does**, page by page (homepage, organisations, Join us, certificates, dashboard, newsletter): [`my-culture-app/docs/FEATURES.md`](my-culture-app/docs/FEATURES.md)
- **Setup, development, tests and deployment:** [`my-culture-app/README.md`](my-culture-app/README.md)
- **GitHub setup** (CI, branch protection, Dependabot, what changes when the repository is private, how to make a copy): [`my-culture-app/docs/GITHUB.md`](my-culture-app/docs/GITHUB.md)

## Quick start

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

- App: https://my-culture-app.vercel.app (Vercel project `my-culture-app`, root directory `my-culture-app`)
- Pull requests get a preview deployment; `main` deploys to production.
- **Coming-soon mode is on:** production shows only a holding page (plus Impressum and Datenschutz) until launch. The full site runs locally and on previews.
- **The newsletter is switched off** until email works and the Datenschutzerklärung covers it. A super admin turns it on in Dashboard > Newsletter; no redeploy needed.

## Contributing

Work on a feature branch, open a pull request against `main`, and use Conventional Commits (`feat:`, `fix:`, `docs:` …). CI (lint and types, unit tests, audit, end-to-end tests) must pass before merging.
