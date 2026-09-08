# Local development

## Build phases

The project is built frontend-first (see
[11-implementation-plan.md](11-implementation-plan.md)):

- **Phase 1** — only `packages/web` and `packages/shared` exist. The frontend
  runs against **Mock Service Worker** (`packages/web/src/mocks/`); there is no
  `api` package, no Postgres, and no `.env` beyond `APP_ENV`. Skip every Docker
  and database step below.
- **Phase 2** — `packages/api` and Postgres are added. The full setup below
  applies, and MSW is switched off to run against the real API.

## Prerequisites

- Node — version pinned in `.nvmrc` and `package.json` `engines`.
- npm — the repo uses npm workspaces; do not use another package manager.
- Docker — for local Postgres (Phase 2 only). A native Postgres 16 install also
  works.

## First-time setup

```
npm install                    # installs all workspaces
cp .env.example .env           # then fill in the values below
docker compose up -d db        # local Postgres on localhost:5432
npm run db:migrate             # applies committed migrations
npm run db:seed                # optional: a demo user and a handful of foods
```

## Environment variables

Local values live in `.env`, which is git-ignored. `.env.example` lists every
key with a blank or safe default and is committed.

| Key | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string. |
| `SESSION_SECRET` | Signs the session cookie. Any random string locally. |
| `GEMINI_API_KEY` | Extraction and macro fallback — Google AI Studio key, free tier. |
| `USDA_FDC_API_KEY` | USDA FoodData Central — a free data.gov key. |
| `SENTRY_DSN` | Leave blank locally to disable Sentry. |
| `APP_ENV` | `dev` locally. Tags Sentry and selects the config profile. |

The `web` client can only read `VITE_`-prefixed vars, so in Phase 1 it uses
`VITE_SENTRY_DSN` and `VITE_APP_ENV` (both optional; blank disables Sentry). The
`api` package uses the unprefixed names above.

## Running

**Phase 1** — frontend only, MSW serving `/api`:

```
npm run dev --workspace=packages/web     # web on :5173, MSW enabled
```

**Phase 2** — frontend + real API:

```
npm run dev                              # api on :3000 and web on :5173, both watching
```

MSW is toggled with `VITE_USE_MOCKS` (`1` = mocks, the Phase 1 default; `0` =
proxy `/api` to `http://localhost:3000`).

## Database work

```
npm run db:generate    # after changing Drizzle schema: writes a new SQL migration
npm run db:migrate     # applies pending migrations
npm run db:studio      # Drizzle Studio, for inspecting local data
```

`packages/api` integration tests use their own database. Once:

```
docker compose exec db createdb -U platewise platewise_test
cp .env.test.example .env.test
```

The test run migrates it automatically; CI provisions the same database as a
service.

Generated migration files are committed. They are **never edited after they
land** — a mistake is corrected by a new migration.

## Checks

```
npm run lint           # eslint + prettier, all workspaces
npm run typecheck      # tsc --noEmit, all workspaces
npm run test           # unit and integration tests
```

All three run in CI on every push and must pass before a merge to `main`.

## Conventions

- **Branches** — short-lived, cut from `main`, named `stage-<n>-<slug>` or
  `<type>/<slug>`.
- **Commits** — imperative subject, present tense, one logical change each.
- **Shared types** — anything crossing the `web` / `api` boundary is defined in
  `packages/shared` and imported from there on both sides, never redeclared.
- **Config** — tunable numbers are added to `packages/api/src/config` and
  documented in [config.md](06-config.md), never inlined into logic.
- **Scope** — build only what the current stage in
  [implementation-plan.md](11-implementation-plan.md) calls for.
