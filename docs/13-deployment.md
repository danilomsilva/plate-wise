# Deployment

## Environments

Three, each fully isolated: its own Railway environment, its own Postgres
instance, its own secrets, its own Sentry environment tag.

| Environment | Purpose | Database | Deploys when |
|---|---|---|---|
| `dev` | Local development. | Local Docker Postgres. | n/a — runs on the developer's machine. |
| `staging` | Shared testing before a change is considered ready. | Railway Postgres (staging). | Every push to `main`. |
| `production` | The live app for real households. | Railway Postgres (production). | A semver tag (`vX.Y.Z`) is pushed. |

Nothing deploys straight to production. A change reaches production only after it
has been on `main` — and therefore on staging — and a tag is cut from `main`.

```mermaid
flowchart LR
  dev["local dev"] -->|"open PR"| pr["PR on main"]
  pr -->|"merge"| main["main"]
  main -->|"auto"| staging["staging"]
  main -->|"git tag vX.Y.Z"| prod["production"]
```

## Railway layout

One Railway project, two deployed environments (`staging`, `production`). Each
contains three services, all from this repository:

| Service | Root directory | Build | Run |
|---|---|---|---|
| `api` | `packages/api` | `npm ci && npm run build` | `npm run start` |
| `web` | `packages/web` | `npm ci && npm run build` | static serve of `dist/` |
| `db` | — | Railway Postgres plugin | — |

`packages/shared` is source-only TypeScript, compiled as part of each consumer's
build; it is not deployed on its own. Region: EU (Amsterdam) for every service.

## Secrets

Set per environment in Railway, never in the repo:

| Key | Notes |
|---|---|
| `DATABASE_URL` | Provided by the Railway Postgres plugin. |
| `SESSION_SECRET` | Distinct random value per environment. |
| `GEMINI_API_KEY` | Google AI Studio key (free tier). Separate key per environment so a leak is contained. |
| `USDA_FDC_API_KEY` | Separate key preferred; may be shared. |
| `SENTRY_DSN` | Per environment, or one DSN with the environment tag. |
| `APP_ENV` | `staging` or `production`. |

## Release procedure

**To staging.** Merge to `main`. Railway builds and deploys all three services.
Migrations run automatically as a release step — `npm run db:migrate` before the
new `api` starts accepting traffic.

**To production.**

1. Confirm staging is healthy and the change has been exercised there.
2. Tag `main`: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. Railway builds the production environment from that tag; the same migration
   release step runs first.
4. Verify: health check, sign in, log a meal, view the day.

## Migrations in deployed environments

- Applied by the release step, before the new server accepts traffic.
- Forward-only. A bad migration is fixed by a new migration, never by editing or
  reverting a committed one.
- The release step takes a Railway database snapshot first, so a failed release
  can be restored.

## Rollback

- **Application** — redeploy the previous tag (production) or the previous `main`
  commit (staging) from the Railway dashboard.
- **Database** — restore the pre-deploy snapshot. Needed only when a migration is
  at fault.

## Monitoring

Sentry receives errors from `web` and `api` in every deployed environment,
tagged with `APP_ENV`. Production alerts are separated from staging noise by that
tag.
