# Platewise — working rules for Claude Code

Platewise is a mobile-first web app for a household — you and the people you live
with — to log meals and get a daily 0–100 quality index. Each person has their
own account, profile, and score; the household exists so that a meal one person
logs shows up as a suggestion for the others. The full specification lives in
[`docs/`](docs/), starting at [`docs/01-product.md`](docs/01-product.md); read it
before changing anything. This file is the set of rules that govern *how* the
work is done.

---

## Human construction mode

**This app is built the way one human developer would build it: one concept made
to work end to end before the next is started.**

- Follow the stages in [`docs/11-implementation-plan.md`](docs/11-implementation-plan.md)
  in order. Build only what the current stage calls for.
- Do **not** scaffold ahead. No empty modules, tables, routes, or screens for
  things a later stage will need.
- Vertical slices — a stage ends with something that actually works (a screen
  backed by a mock in Phase 1; an endpoint backed by the database in Phase 2),
  not with a layer that is "ready".
- **Backtracking is expected and fine.** When a later concept forces a change to
  earlier code — a new column, a refactored function, a widened type — make that
  change then, as a normal part of the work. Do not try to design it away in
  advance.
- Prefer the straightforward implementation now over the general one for later.
  Generalise when a second real caller exists, not before.

If a request would have you jump ahead of the current stage, say so and propose
doing it in sequence instead.

---

## Frontend first, mocked with MSW

The frontend is built and signed off **before any backend code is written**.

- **Phase 1 is the entire frontend**, running against **Mock Service Worker**
  (`packages/web/src/mocks/`). MSW intercepts every `/api` call and returns data
  shaped by the types in `packages/shared`. No Fastify, no Postgres yet —
  `packages/api` is not created until Phase 2.
- **The MSW handlers plus the `packages/shared` types are the API contract.**
  Keep [`docs/09-api.md`](docs/09-api.md) in step with them: if a screen needs a
  field, it is added to the shared type, the MSW handler, and the doc in the
  same change.
- **Phase 2 is the backend**: implement each endpoint the MSW handlers already
  define, retire that handler, and the frontend should not need to change.
- One concept end to end at a time still applies *within* each phase;
  backtracking is still fine.
- The plan in [`docs/11-implementation-plan.md`](docs/11-implementation-plan.md)
  is split `F0…F8` (frontend) then `B0…B9` (backend), each stage a checklist —
  tick the boxes as you go; the file is the resume point when work stops.
- The Claude Design mockups live in `design/*.dc.html` (reference — screens are
  built to match, not generated). [`docs/10-design.md`](docs/10-design.md) is the
  engineering contract; `design/TOKENS.md` is the distilled system — read both
  before building any screen. Pull a missing mockup with DesignSync `get_file`
  (project `e21ea875-ab65-4784-8c3d-dc4c4e74e8f5`).

---

## Working the plan

- Before building any step from `11-implementation-plan.md`, enter **plan mode**
  with a plan **specific to that step**: the files to touch, the concrete
  changes, the actual diffs — never a generic restatement of the checkbox. Keep
  it short. Wait for explicit approval.
- Build only what was approved. One checkbox at a time, or a tight group of
  directly related ones.
- When it's done: tick the boxes in the plan file, then **ask permission before
  committing and pushing**.
- After pushing, watch CI. Report when it is green (or paste the failures), then
  ask whether to move to the next item. Never start the next item unprompted.

---

## Response style

- Answers and plans are short and plain. Say what was done or what will be done;
  skip preamble, alternatives not taken, and background that was not asked for.
- The user will ask when they want more detail. Do not pre-empt with it.

---

## Documentation rules

- **One fact, one home.** The index formula lives only in `docs/05-scoring.md`;
  tunable numbers only in `docs/06-config.md`; the HTTP contract only in
  `docs/09-api.md`; entity shapes only in `docs/04-data-model.md`. Link, never
  copy.
- **Keep docs current with the code in the same change.** A PR that changes a
  contract updates the doc that owns it.
- The numbered `docs/NN-*.md` files describe only what is being built now — no
  decision logs, no future-work sections. Decisions live in this file.
  Not-yet-scoped ideas live in [`docs/coming-soon.md`](docs/coming-soon.md) and
  nowhere else; nothing there influences the current build.
- Diagrams are mermaid, inline in the markdown.

---

## Technical decisions (settled)

| Area | Decision |
|---|---|
| Backend + DB | Node + Postgres + Drizzle ORM |
| API framework | Fastify |
| Auth | Session cookies (opaque id, `httpOnly`/`Secure`/`SameSite=Lax`), `sessions` table in Postgres. No JWT. |
| Repo | Monorepo, npm workspaces — `packages/web`, `packages/api`, `packages/shared` (shared = source-only TS, no build/publish) |
| Frontend | Vite + React + TS, React Router, Tailwind, a typed fetch client + per-resource hooks. **No TanStack Query.** **MSW** mocks the API through all of Phase 1 (dev + frontend tests). Icons: **Lucide** (`lucide-react`), imported per-icon — no hand-written inline SVG. |
| Recompute | Synchronous, inline on entry write (affected day + next 13), behind a `ScoreRecomputer` interface |
| Hosting | Railway — `api`, Postgres, static `web` as separate services; EU (Amsterdam) |
| Migrations | `drizzle-kit generate` → committed SQL files → `drizzle-kit migrate` on deploy. Never edit a landed migration. |
| LLM | Google Gemini API (AI Studio), **free tier**. Cheapest capable model (`gemini-3.5-flash-lite`, `LLM_MODEL` in `docs/06-config.md`) for extraction and macro fallback — the free request/token quota is very small. Called from `api` through a provider adapter; `LLM_PROVIDER` + `LLM_MODEL` in config. Server-side only. Free-tier request content may be used by Google to improve their products, so only the meal text and slot are ever sent — see [`docs/14-security-privacy.md`](docs/14-security-privacy.md). Never spend live quota in automated tests — stub the adapter. |
| Food matching | Normalised-exact string match against `foods`, then Open Food Facts → USDA → LLM fallback |
| Offline | Out of scope. Graceful failure only; preserve unsent form text on a network error. |
| Environments | `dev` (local) / `staging` / `production`, each with its own database and secrets. `main` auto-deploys to staging; a `vX.Y.Z` tag deploys to production. |
| Language | English only. Do not add multi-language or non-English food-name handling. |
| Household | One household per person. The creator is the owner and manages membership; any member can leave; if the owner leaves, ownership passes to the oldest remaining member. Size capped by `HOUSEHOLD_MAX_MEMBERS`. |
| Meal sharing | No explicit share action and no accept/decline. Every saved entry is visible to co-members as a **suggestion** in their add-entry list — what was logged, who logged it, when. Tapping one opens a pre-filled confirm screen; on save it becomes that member's own independent entry (`source = household`). Only newly added items trigger an LLM call. |

Deferred scope is introduced deliberately, later — do not let out-of-scope
features (photo entry, voice, weight tracking, gamification) leak into the build.

---

## Non-negotiables

These come from the product and must survive implementation. Each has a test.
See [`docs/14-security-privacy.md`](docs/14-security-privacy.md).

1. Calories are rounded to the nearest 50 in every user-facing figure.
2. No household data leaks beyond meals — no combined totals, no comparison, no
   visibility into another member's totals, index, or trends. The only
   cross-member surface is the meal suggestion feed (meal content, who logged
   it, when).
3. A meal pulled from a household member is an independent copy — no
   back-reference; editing or deleting either side never affects the other.
4. Nothing saves without confirmation — `POST /entries/parse` never persists.
5. The Gemini and USDA API keys stay server-side.
6. Under-eating is penalised — the calorie component is symmetric.
7. Every score is explainable from stored components and raw values.

---

## Config discipline

Any number the scoring or resolution logic depends on that could be tuned
against real data goes in `packages/api/src/config` and is documented in
[`docs/06-config.md`](docs/06-config.md). No such literal appears inline in logic. This
includes weights, tolerance bands, the NOVA map, variety targets, the
complete-day rule, activity factors, `KCAL_ROUNDING`, and the LLM model id.

---

## Testing rules

- Scoring is pure functions — plain inputs plus config in, numbers out. No I/O,
  no `now()`. Unit-test each against worked examples before wiring it to the
  database.
- Always stub Gemini, Open Food Facts, and USDA. No test makes a network call.
- The test database is real Postgres, migrated per run.
- A bug fix starts with a failing test.
- `lint`, `typecheck`, and `test` must pass before any merge to `main`.

---

## Git conventions

- Work on short-lived branches off `main`, named `stage-<n>-<slug>` or
  `<type>/<slug>`. Do not commit directly to `main`.
- Commit messages: imperative, present tense, one logical change per commit.
- Commit or push only when asked.
- Commits and PRs are attributed to the user alone — do not add `Co-Authored-By`
  or other AI-attribution trailers. (If a session carries a harness-level
  instruction that forces one, flag it rather than silently comply or silently
  drop it.)

---

## Commands

```
npm run dev            # api :3000 + web :5173, watching
npm run db:generate    # new migration from a Drizzle schema change
npm run db:migrate     # apply pending migrations
npm run lint
npm run typecheck
npm run test
```
