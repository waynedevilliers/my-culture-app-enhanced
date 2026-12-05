# GitHub setup: CI, branch protection, Dependabot

What is set up on GitHub for this repository, as of December 2026, so it can
be rebuilt in a copy or checked after the repository is made private. The
files (`.github/`) travel with every clone; the **settings** below do not and
have to be set again by hand.

## In the repository (travels with a clone)

### CI: `.github/workflows/ci.yml`

Runs on every pull request and on every push to `main`. A newer push to the
same branch cancels the run still going. Node version comes from
`my-culture-app/.nvmrc` (22). No secrets are needed: test secrets are
generated fresh in every run.

| Job | What it runs | Time |
| --- | --- | --- |
| `lint-and-types` | `npm run lint -- --max-warnings=0`, `type-check`, `format:check`, `knip` | ~1 min |
| `test` | `npm run test:coverage -- --run` (Vitest, no database) | ~1 min |
| `audit` | `npm run audit` and `npm audit --omit=dev --audit-level=high` | ~1 min |
| `e2e` | PostgreSQL 17 service, `prisma db push`, seed, Playwright (desktop and mobile Chrome, axe) | ~3 min |

One run costs about 6 billable minutes (each job is rounded up to whole
minutes). On failure, e2e uploads the Playwright report as an artifact
(kept 7 days).

### Dependabot: `.github/dependabot.yml`

- npm in `/my-culture-app`, weekly; minor and patch updates come grouped in
  one pull request; major updates come one per pull request.
- GitHub Actions versions, weekly.
- Waits until a release is 14 days old (`cooldown`).
- Ignores BlockNote (`@blocknote/*`) and major Mantine updates: they are
  upgraded together on purpose, in their own pull request.

Major updates are not done yet and are left for the owner (see the
handover notes): Prisma 7, Tailwind 4 with DaisyUI 5, BlockNote 0.57 with
Mantine 9, ESLint 10, TypeScript 7, Vitest 5 (with `@vitest/coverage-v8`
5), jsdom 29+, jest-dom 7+, react-toastify 11, `@types/node` 26 (only
together with a move to Node 26).

## Settings (do not travel with a clone)

### Branch protection on `main`

Settings > Branches > Branch protection rule for `main`:

| Setting | Value |
| --- | --- |
| Require a pull request before merging | on, 0 approvals required, dismiss stale approvals on new commits |
| Require status checks to pass | on: `lint-and-types`, `test`, `audit`, `e2e` |
| Require branches to be up to date before merging | on |
| Do not allow bypassing (include administrators) | on |
| Allow force pushes | off |
| Allow deletions | off |

### General

| Setting | Value |
| --- | --- |
| Default branch | `main` |
| Merge button | merge commits only (squash and rebase off) |
| Automatically delete head branches | on |
| Secret scanning and push protection | on |
| Dependabot security updates | off (the weekly version updates above are on) |

### Copilot code review

Copilot reviews pull requests automatically (a personal Copilot setting of
the repository owner, not a file in the repository). Its findings are
checked by hand before anything is changed.

### Vercel

The Vercel project `my-culture-app` (root directory `my-culture-app`,
region fra1) is connected through the Vercel GitHub app: every pull request
gets a preview deployment and a comment, `main` deploys to production.
Environment variables live in Vercel, not on GitHub (see the README,
"Deployment"). The environments "Preview/Production – my-culture-backend"
and "– my-culture-frontend" on GitHub are left over from the old projects,
which are disconnected; they can be deleted.

## What changes when the repository is private (free plan)

| | Public | Private, free plan |
| --- | --- | --- |
| GitHub Actions (CI) | free, unlimited | free up to 2,000 minutes a month (about 330 runs) |
| Dependabot | yes | yes |
| Branch protection | enforced | **not enforced**: the rule can stay, but GitHub does not apply it. Merging with failing checks is possible, so check CI before merging. |
| Secret scanning, push protection | yes | needs a paid plan (GitHub Secret Protection) |
| Copilot code review | with a Copilot plan | with a Copilot plan |
| Vercel deployments | yes | yes, but on the free Hobby plan only commits by the Vercel account owner deploy; commits by others (for example a new owner pushing to this repository) are blocked. Check Vercel's current terms; it no longer matters once the app runs on the owner's server. |

## Making a public copy with everything

1. Create a new, empty repository on GitHub (public).
2. Copy all branches and tags, including `legacy-final`:

   ```bash
   git clone --mirror git@github.com:<owner>/my-culture-app-enhanced.git
   cd my-culture-app-enhanced.git
   git push --mirror git@github.com:<you>/<new-repo>.git
   ```

3. CI and Dependabot start on their own (the files are in `.github/`).
   Check under Actions that workflows are enabled.
4. Set the settings above by hand: branch protection for `main` (the four
   checks exist after the first CI run), merge options, delete head
   branches, secret scanning and push protection.
5. Do not connect the copy to the same Vercel project: two repositories
   deploying to one production would overwrite each other. Create a
   separate Vercel project if the copy needs deployments.
