# Architecture

## Shape of the system

Three deployable units, one repository.

```mermaid
flowchart LR
  subgraph Browser["Browser (untrusted)"]
    web["web — React SPA"]
  end
  subgraph Railway["Railway — EU (Amsterdam)"]
    api["api — Fastify"]
    db[("Postgres")]
  end
  off["Open Food Facts"]
  usda["USDA FoodData Central"]
  gemini["Google Gemini API"]
  sentry["Sentry"]

  web -->|"HTTPS + session cookie"| api
  api --> db
  api -->|"server-side key"| gemini
  api --> off
  api -->|"server-side key"| usda
  web --> sentry
  api --> sentry
```

| Unit | Package | Responsibility |
|---|---|---|
| **web** | `packages/web` | Vite + React + TypeScript SPA. React Router for screens, Tailwind for styling (tokens from [design.md](10-design.md)), a typed fetch client plus per-resource hooks for data. Talks only to `api`. Holds no secrets and never calls Gemini, Open Food Facts, or USDA. |
| **api** | `packages/api` | Fastify + TypeScript. Owns authentication, every database access, every external call, and all scoring. The only place the Gemini and USDA keys exist. |
| **Postgres** | — | Single source of truth. Schema managed by Drizzle migrations. |
| **shared** | `packages/shared` | TypeScript types only, imported by both `web` and `api`. Mirrors the contracts in [api.md](09-api.md), [llm-extraction.md](07-llm-extraction.md), and [data-model.md](04-data-model.md). Compiled as part of each consumer's build; not deployed on its own. |

> This describes the finished system. It is built frontend-first: through Phase 1
> ([11-implementation-plan.md](11-implementation-plan.md)) `web` runs entirely
> against Mock Service Worker (`packages/web/src/mocks/`) — no `api`, no
> Postgres. `packages/api` is added in Phase 2 and the mocks are retired
> endpoint by endpoint.

## Trust boundary

The browser is untrusted. Everything authoritative or secret lives in `api`:

- API keys for Gemini and USDA; the session secret; password hashing.
- All scoring maths — the client renders an index, never computes one.
- Authorisation — every request resolves to the session's user and may touch
  only that user's rows. The one cross-member path is the meal suggestion feed
  (see [Households and suggestions](#households-and-suggestions)): another
  member's `display_name` and recent meals, never their totals, index, or
  trends.

## The logging pipeline

Logging a meal is two request/response cycles. Nothing is written until the
second one.

```mermaid
sequenceDiagram
  participant U as web
  participant A as api
  participant L as Gemini
  participant N as Cache / OFF / USDA

  U->>A: POST /entries/parse { slot, text }
  A->>L: extract items (strict JSON)
  L-->>A: items[]
  loop each item
    A->>N: resolve (cache → OFF → USDA → LLM)
    N-->>A: per-100g macros + NOVA + food group
  end
  A-->>U: resolved items (unsaved)
  Note over U: user edits quantities, swaps, adds, removes — local arithmetic only
  U->>A: POST /entries { slot, date, items[] }
  A->>A: persist entry + items
  A->>A: recompute scores (this day + next 13)
  A-->>U: saved entry
```

- `/entries/parse` is **stateless and non-persisting**. It exists so the user
  can correct the machine's guesses before committing.
- Editing a quantity on the confirm screen is arithmetic in the browser; it
  never calls `api` again until save.
- Quick re-log and household suggestions skip the LLM entirely — the source
  entry's already-resolved items load straight into the confirm screen. Only a
  genuinely new item the user types in is sent for extraction and resolution.

Stage detail: [llm-extraction.md](07-llm-extraction.md),
[nutrition-resolution.md](08-nutrition-resolution.md).

## Households and suggestions

A household groups accounts belonging to people who live together. One member is
the owner and manages membership; a person is in one household at a time
([data-model.md](04-data-model.md)).

The household has exactly one effect on the daily loop: `GET /entries/suggestions`
returns, alongside the caller's own recent and frequent meals, the meals other
members logged within `SUGGESTIONS_HOUSEHOLD_LOOKBACK_DAYS`, each tagged with who
logged it and when. Tapping one opens the confirm screen pre-filled from that
entry's resolved items; on save it is persisted as a new, independent entry owned
by the caller (`source = household`, `copied_from_entry_id` set as a provenance
note). Editing or deleting either entry afterwards has no effect on the other.

Nothing else crosses between members. Scores, totals, and trends are computed and
stored strictly per user and are never combined or exposed across the household.

## Scoring and recompute

`daily_scores` is materialised: one row per user per day holding the index, its
components, and the raw inputs that produced them ([data-model.md](04-data-model.md),
[scoring.md](05-scoring.md)).

Any create, edit, or delete of an entry invalidates that day's score. Because
the variety subscore reads a rolling 14-day window, it also invalidates the
**following 13 days**. Recompute walks all 14 dates and rewrites their rows.

```mermaid
flowchart LR
  E["entry changed on day D"] --> R["recompute D … D+13"]
  R --> S1["daily_scores[D]"]
  R --> S2["daily_scores[D+1]"]
  R --> Sd["…"]
  R --> S14["daily_scores[D+13]"]
```

Recompute runs **synchronously**, inside the request that changed the entry,
before the response returns. It sits behind one interface:

```ts
interface ScoreRecomputer {
  recomputeFrom(userId: string, date: LocalDate): Promise<void>;
}
```

Nothing else in the codebase knows how recompute happens — only that changing an
entry must call it.

## Dates and time

- Every timestamp is stored in UTC (`timestamptz`).
- An entry's `date` is the local calendar date in the user's timezone at write
  time. There is no special day boundary — a 01:00 snack belongs to the day that
  just started.
- Changing the profile timezone does not move existing entries.

## Environments

Three isolated environments — `dev` (local), `staging`, `production` — each with
its own database and secrets. See [deployment.md](13-deployment.md).

## Monitoring

Sentry on both `web` and `api`, tagged with the environment name. Request logs
record method, path, status, and user id — never request bodies.
