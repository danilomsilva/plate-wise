# Implementation plan

Built the way one developer would take it: one concept made to work end to end
before the next, in vertical slices. Backtracking when a later concept forces a
change to earlier code is expected and fine.

The build has two phases:

- **Phase 1 — the whole frontend, against Mock Service Worker.** Every screen and
  flow, with MSW (`packages/web/src/mocks/`) intercepting every `/api` call and
  returning data shaped by `packages/shared` types. No `api` package, no
  Postgres. The MSW handlers plus the shared types **are** the API contract.
- **Phase 2 — the backend.** Implement each endpoint the MSW handlers already
  define, retire that handler, and the frontend should not change.

Every checkbox is **one reviewable unit of work** — roughly one small commit.
Tick them as you go; this file is the resume point when work stops. Nothing is
built ahead of its stage.

```mermaid
flowchart LR
  subgraph P1["Phase 1 — Frontend (MSW-mocked)"]
    direction LR
    F0["F0 skeleton + MSW"] --> F1["F1 auth + onboarding"] --> F2["F2 add + parse + confirm"] --> F3["F3 save + day + home"] --> F4["F4 scoring views"] --> F5["F5 history"] --> F6["F6 households"] --> F7["F7 settings + states"] --> F8["F8 sign-off"]
  end
  subgraph P2["Phase 2 — Backend (real API)"]
    direction LR
    B0["B0 api + db"] --> B1["B1 auth + profile"] --> B2["B2 extraction"] --> B3["B3 resolution"] --> B4["B4 entries"] --> B5["B5 scoring engine"] --> B6["B6 recompute"] --> B7["B7 households"] --> B8["B8 reset + rules"] --> B9["B9 cutover"]
  end
  F8 --> B0
  B3 -.->|"dogfood real parsing a few days"| B5
```

---

# Phase 1 — Frontend

## F0 — Skeleton + MSW

*Goal: the app shell runs and a mocked API call round-trips through MSW.*

**Monorepo root**
- [x] Create the repo root `package.json` — `"private": true`, `workspaces: ["packages/*"]`
- [x] Add `.gitignore`, `.nvmrc`, and `engines.node` in the root `package.json`
- [x] Add `tsconfig.base.json` with the shared compiler options
- [x] Add ESLint + Prettier config at the root
- [x] Add the CI workflow: `lint`, `typecheck`, `test` on every push

**`packages/shared`**
- [x] Create `packages/shared` with its `package.json` and a `tsconfig.json` that extends the base (source-only, no build step)
- [x] Add a `Health` type and export it from the package entry point

**`packages/web` scaffold**
- [x] Scaffold `packages/web` with Vite + React + TypeScript
- [x] Point the `web` tsconfig at the base config and add a path alias to `packages/shared`
- [x] Import `Health` from `packages/shared` in `web` to prove the alias resolves

**Web foundations**
- [x] Add Tailwind to `web`; confirm one utility class renders
- [x] Add React Router; render a single placeholder route at `/`
- [x] Build the base layout shell — app frame with a header slot, a main content slot, and a bottom-nav slot (no nav items yet)

**Fetch client + MSW**
- [x] Add the typed `apiClient` — targets `/api`, returns parsed JSON or throws the shared error shape
- [x] Install MSW; generate the worker; add `src/mocks/browser.ts` and an empty `src/mocks/handlers.ts`
- [x] Start MSW from `main.tsx` when `VITE_USE_MOCKS` is on, and log that it is active
- [x] Add a `GET /api/health` MSW handler returning a `Health` payload
- [x] Add a `useHealth` hook and render its value on the placeholder route

**Observability**
- [x] Initialise Sentry in `web`, tagged with `APP_ENV`; confirm an error is captured in dev

*Done when: `npm run dev --workspace=packages/web` serves the app and the health value shown came through MSW.*

## F1 — Auth & onboarding (mocked)

*Goal: sign up, sign in, onboard, and stay "signed in" across reloads — on mocks.*

**Shared types**
- [x] Add `SignupBody`, `LoginBody`, `ResetBody`, `ResetConfirmBody`
- [x] Add `Sex` and `ActivityLevel` unions
- [x] Add the `Profile` type (all onboarding fields + `display_name` + `maintenance_kcal`)
- [x] Add `HouseholdSummary` (nullable; returned by `/me`)

**Design foundation**
- [x] Pull the Claude Design mockups into `design/*.dc.html` (+ `TOKENS.md`)
- [x] Palette + type tokens from the design in `index.css` `@theme`
- [x] Load IBM Plex Mono (figures only); set page background + antialiasing
- [x] Repoint the existing Layout / Home to the tokens

**MSW auth backbone**
- [x] Add the in-memory mock store module — users map, current session id
- [x] Simulate the session cookie in MSW — set on login/signup, cleared on logout, read per request
- [x] Handler: `POST /auth/signup`
- [x] Handler: `POST /auth/login`
- [x] Handler: `POST /auth/logout`
- [x] Handlers: `POST /auth/reset` and `POST /auth/reset/confirm` (accept-and-noop with realistic responses)

**MSW profile**
- [x] Handler: `GET /me`
- [x] Handler: `PATCH /me` — merge fields, echo back, return a placeholder `maintenance_kcal`

**Auth screens** — built to `design/Sign In and Sign Up.dc.html`; also added the
Welcome (first-visit) screen the design front-doors with, plus `/reset` and
`/onboarding` placeholders for later groups.
- [x] Sign in screen — email + password fields with client-side validation
- [x] Sign in — call `POST /auth/login`, show error responses inline
- [x] Sign up screen — email + password + confirm, with validation
- [x] Sign up — call `POST /auth/signup`, then route into onboarding

**Onboarding (one field group per step so each is reviewable)** — built to
`design/Onboarding.dc.html`; split 5a shell → 5b field steps → 5c submit +
estimate reveal. Added a "display name" step (mockup has none but `Profile`
needs it); dropped the mockup's step-7 partner invite (households → Settings).
- [x] Onboarding shell — multi-step form frame with progress and back/next
- [x] Step: display name
- [x] Step: date of birth
- [x] Step: sex at birth, with the copy explaining why it is asked
- [x] Step: height and weight
- [x] Step: activity level — the five options, each described
- [x] Step: timezone, defaulted from the device
- [x] Onboarding submit — `PATCH /me`, then route to Home

**Guarding & persistence**
- [x] Route guard: no session → redirect to Sign in (→ `/welcome`, the design's front door)
- [x] Route guard: session but onboarding incomplete → redirect to onboarding
- [x] On app load, call `GET /me` to restore the signed-in state

**Settings (minimal)**
- [x] Settings screen shell with a read-only profile section
- [x] Inline edit of one profile field wired to `PATCH /me` (full edit is F7)

*Done when: sign-up → onboarding → reload → still in the flow, all on mocks.*

## F2 — Add entry, parse, confirm (mocked)

*Goal: the highest-traffic path — type a meal, see resolved items, adjust.*

**Shared types**
- [x] `Slot` union — `breakfast | lunch | dinner | snack`
- [x] `ParseRequest` — `slot`, `text`
- [x] `ResolvedItem` — name, quantity, unit, kcal, protein_g, carbs_g, fat_g, nova_group, nova_source, food_group, assumed_quantity, estimated, confidence
- [x] `ParseResponse` — `items: ResolvedItem[]`

**MSW parse**
- [x] Add a fixture set of resolved items keyed by keyword (chicken, rice, salad, olive oil, …)
- [x] Handler: `POST /entries/parse` — match keywords, return items, some flagged `assumed` / `estimated`
- [x] Add an artificial delay and an error-trigger keyword for state testing

**Add entry screen**
- [x] Slot picker component — four options, current slot preselected by time of day
- [x] Free-text meal input with a submit action
- [x] Wire submit → `POST /entries/parse` → navigate to the confirm screen with the result
- [x] Loading state while parsing
- [x] Error state — message shown, typed text preserved and editable

**Confirm screen — display**
- [x] Confirm screen layout — item list, sticky running total, primary/secondary actions
- [x] Item row — name, quantity + unit, kcal
- [x] "Assumed quantity" marker on the relevant rows
- [x] "Estimated" marker on unmatched rows
- [x] Running total, rounded to `KCAL_ROUNDING` (50)

**Confirm screen — editing (each interaction separately)**
- [x] Inline edit of an item's quantity
- [x] Recalculate that item's kcal/macros locally from the per-100g values on change
- [x] Recalculate the running total on any change
- [x] Remove an item
- [x] Add a missing item — a row capturing name + quantity (resolution deferred; just enters the list)
- [x] Swap the matched food for an item, from a short mock alternatives list

**Confirm screen — actions**
- [x] "Re-describe" → back to Add entry with the text prefilled, re-parse
- [x] "Save" — enabled/disabled logic; wired to persistence in F3

*Done when: a typed meal produces an editable confirm screen whose totals react to every edit.*

## F3 — Save, day view, home (mocked, calories only)

*Goal: the full daily loop end to end on mocks — calories only, no scoring.*

**Shared types**
- [x] `EntryItem` — resolved item + id + `food_id?`
- [x] `EntrySource` union — `typed | repeat | household`
- [x] `Entry` — id, user_id, date, slot, logged_at, source, `copied_from_entry_id?`, items, timestamps
- [x] `SaveEntryBody`
- [x] `DayEntries` — entries for a date + a day total
- [x] `Suggestion` — a confirm-ready item list + `source_entry_id`, optional `logged_by` / `logged_at`

**MSW entries**
- [x] Extend the mock store with an entries collection keyed by user + date
- [x] Handler: `POST /entries` — persist, assign id/timestamps, derive `date`
- [x] Handler: `GET /entries?date=` — that date's entries + total
- [x] Handler: `PATCH /entries/:id`
- [x] Handler: `DELETE /entries/:id`
- [x] Handler: `GET /entries/suggestions?slot=` — own recent + frequent (no household yet)

**Save flow**
- [x] Wire the confirm screen "Save" → `POST /entries` → navigate to the day view
- [x] Editable entry timestamp on the confirm screen
- [x] Editable entry date on the confirm screen (default today)

**Day view**
- [x] Day view layout — date header with prev/next, slot sections
- [x] Render entries grouped by slot
- [x] Per-entry summary row — item count, entry kcal (rounded)
- [x] Day total, rounded to 50
- [x] Open an entry into the confirm screen for editing
- [x] Delete an entry from the day view, with confirmation
- [x] Empty state for a day with no entries

**Home (calories only)**
- [x] Home layout — greeting, today's summary card, an Add button
- [x] Today's slot summary — which slots have entries
- [x] Today's calorie total, rounded, as the primary figure for now
- [x] Add button → Add entry screen

**Quick re-log**
- [x] Suggestions list on the Add entry screen, below the text box
- [x] Suggestion row — meal summary + kcal
- [x] Tapping a suggestion → confirm screen prefilled, no parse call

*Done when: pick slot → type → confirm → save → see it on Home and Day view; edit and delete work.*

## F4 — Scoring views (mocked)

*Goal: the index and its breakdown, shown from mock score data.*

**Shared types**
- [x] `DailyScore` — index, calorie_component, quality_component, nova_subscore, variety_subscore, total_kcal, maintenance_kcal_at_time, complete, nova_confidence
- [x] `ScoreBreakdown` — per-item contributions to NOVA and variety; the two halves

**MSW scores**
- [x] Seed the mock store with a few days of scores derived from the mock entries
- [x] Handler: `GET /scores/day?date=` — the `DailyScore` + breakdown
- [x] Mock `complete` logic — ≥ 2 slots and ≥ 50% of maintenance
- [x] Mock a `variety_subscore = null` / low-`nova_confidence` case for the first 14 days

**Home — index**
- [x] Replace Home's primary figure with today's index
- [x] One-line plain-English read of the index
- [x] Move calories to a secondary line with the maintenance reference
- [x] "Day not complete yet" treatment when `complete` is false
- [x] Tapping the index → breakdown screen

**Breakdown screen**
- [x] Breakdown layout — index at top, then the two halves
- [x] Calorie half — the distance-from-maintenance band, plainly explained
- [x] Quality half — the NOVA / variety split
- [x] NOVA detail — which foods pulled the score up or down (calorie-weighted)
- [x] Variety detail — distinct foods and groups over 14 days
- [x] Low-`nova_confidence` indicator with an explanation
- [x] "Variety not scored yet (first 14 days)" state

**Day view**
- [x] Incomplete-day marker in the day view, with the reason

*Done when: Home shows an index that opens into a breakdown, with the low-confidence and pre-14-day states visible.*

## F5 — History & suggestions (mocked)

*Goal: week and month trends, richer suggestions.*

**Shared types**
- [x] `WeekScores` — 7 days, average, best, worst
- [x] `MonthScores` — per-day indexes, component averages, ultra-processed share series
- [x] Optional `Comparison` fields on week/month

**MSW history**
- [x] Seed ~5–6 weeks of mock daily scores with variation
- [x] Handler: `GET /scores/week?start=`
- [x] Handler: `GET /scores/month?month=`
- [x] Populate comparison fields only when two full comparable periods exist in the seed

**Week view**
- [x] Week view layout + week navigation
- [x] 7-day strip of index values
- [x] Average index over complete days
- [x] Best and worst complete day
- [x] Incomplete days visibly excluded from the average

**Month view**
- [x] Month view layout + month navigation
- [x] Per-day index chart
- [x] The two component averages plotted separately
- [x] Ultra-processed calorie share over time
- [x] Comparative copy shown only when the comparison fields are present

**Suggestions**
- [x] Rank own suggestions by recency + frequency against the seed
- [x] Cap the list at `SUGGESTIONS_MAX`, most useful first

*Done when: week and month screens render from mock history and never show a comparison on a thin baseline.*

## F6 — Households (mocked)

*Goal: create / join / leave a household and see members' meals as suggestions.*

**Shared types**
- [x] `Household` — id, name, owner user id
- [x] `HouseholdMember` — user id, display_name, joined_at
- [x] `HouseholdInvite` — id, email, status, created_at

**MSW household store**
- [x] Add a household + members + invites to the mock store, plus a second mock user
- [x] Handler: `GET /household`
- [x] Handler: `POST /household` — create, caller = owner + first member
- [x] Handler: `PATCH /household` — rename, owner only
- [x] Handler: `POST /household/invites`
- [x] Handler: `GET /household/invites`
- [x] Handler: `DELETE /household/invites/:id`
- [x] Handler: `POST /household/invites/:id/accept` — with `leave_current` handling
- [x] Handler: `POST /household/invites/:id/decline`
- [x] Handler: `POST /household/leave` — including the owner → oldest-member transfer
- [x] Handler: `DELETE /household/members/:id`

**MSW suggestions — household**
- [x] Extend `GET /entries/suggestions` to include the other member's recent meals
- [x] Tag each household suggestion with `logged_by` and `logged_at`

**Settings — household**
- [x] "No household" state with a Create action
- [x] Create-household form (name)
- [x] Member list with names and join dates
- [x] Invite-by-email form (owner only)
- [x] Pending-invites list with revoke (owner)
- [x] Leave-household action with confirmation
- [x] Remove-member action (owner only)
- [x] Pending-invite prompt for an invitee, with accept / decline

**Add entry — household suggestions**
- [x] Show household suggestions alongside own, labelled "from &lt;name&gt;"
- [x] Tapping one → confirm screen prefilled from that meal
- [x] Adding a new item to a prefilled household meal triggers a parse for that item only
- [x] Saving sets `source = household` and `copied_from_entry_id`

**Isolation check**
- [x] Confirm no mock household endpoint returns another member's totals, index, or trends

*Done when: two mock members — one logs a dinner, the other adjusts it from a suggestion and saves it as their own.*

## F7 — Settings, states, deletion (mocked)

*Goal: the edges — every screen's error / empty / offline state, and account deletion.*

**Settings — full**
- [x] Full profile edit form (all onboarding fields), wired to `PATCH /me`
- [x] Show that editing an energy field changes `maintenance_kcal` (mock recompute)
- [x] Units toggle — metric / imperial display
- [x] Sign-out action
- [x] Account-deletion entry point with a confirmation dialog

**Empty states (one per screen)**
- [x] Home — nothing logged today
- [x] Day view — empty day
- [x] Week / month — not enough data
- [x] Suggestions — none yet
- [x] Household — no household

**Loading states**
- [x] Skeleton for Home
- [x] Skeleton for Day view
- [x] Skeleton for history
- [x] Disabled/spinner state for parse and save

**Offline / failure states**
- [x] Global "you're offline" banner when a request fails with no network
- [x] Parse failure keeps the typed text
- [x] Save failure keeps the confirm screen state
- [x] Retry affordance where safe

**Reset & deletion flows**
- [x] Password-reset request screen → `POST /auth/reset`
- [x] Password-reset confirm screen (token + new password) → `POST /auth/reset/confirm`
- [x] Account-deletion flow → mock teardown → routed to a signed-out state

*Done when: no screen has an undefined state; deletion and reset flows complete on mocks.*

## F8 — Frontend sign-off

*Goal: "happy with all of it" — the gate before backend work begins.*

- [x] Walk every screen on mocks and list UX issues
- [x] Fix the UX issues
- [x] Diff the MSW handlers against [`09-api.md`](09-api.md) — every path, method, status
- [x] Diff the `packages/shared` types against `09-api.md` request/response shapes
- [x] Reconcile each mismatch in the shared type + handler + doc together
- [x] Component test: confirm-screen quantity math and total rounding
- [x] Component test: assumed / estimated markers render correctly
- [x] Component test: route guard redirects
- [x] Flow test: parse → confirm → save (MSW-backed)
- [x] Accessibility pass — labels, focus order, contrast
- [x] Mobile-viewport pass — no horizontal scroll, tap-target sizes
- [x] Record any endpoint whose shape is still uncertain
- [x] Mark the contract frozen

*Done when: the app is fully usable on mocks and the API contract is settled.*

---

# Phase 2 — Backend

Each stage implements real endpoints against the frozen contract, then retires
the matching MSW handlers. The Phase 1 screens should not change.

## B0 — API skeleton + database

*Goal: `web` (MSW off) renders a value from real Fastify + Postgres.*

**`packages/api` scaffold**
- [x] Add `packages/api` to the workspace — `package.json`, `tsconfig.json` extending the base
- [x] Fastify bootstrap with a `GET /health` route
- [x] Error-shape plugin — every error serialised as `{ error: { code, message, details } }`
- [x] Resolve `packages/shared` in `api` via the path alias

**Database**
- [x] Add `docker-compose.yml` with a Postgres 16 service
- [x] Add Drizzle + `drizzle-kit` and `drizzle.config.ts`
- [x] Database connection module reading `DATABASE_URL`
- [x] Generate and commit a first throwaway migration
- [x] `npm run db:migrate` applies it; prove a read at startup

**Config**
- [x] Create `src/config/` and port every constant from [`06-config.md`](06-config.md)
- [x] Add a typed accessor so nothing reads constants inline

**Observability**
- [ ] Initialise Sentry in `api`, tagged per `APP_ENV`
- [ ] Request logging — method, path, status, user id; never bodies

**Cutover switch**
- [ ] Wire `VITE_USE_MOCKS=0` so `web` proxies `/api` to `:3000`
- [ ] Verify `web` (mocks off) renders the health value from real Fastify + Postgres

*Done when: the real health round-trip works with MSW disabled.*

## B1 — Auth, sessions, profile

*Goal: sign-up → onboarding → reload works against the real backend.*

**Migrations**
- [ ] Migration: `users` (incl. `display_name`)
- [ ] Migration: `sessions`

**Auth endpoints**
- [ ] argon2id hashing helper
- [ ] `POST /auth/signup` — create user + session, set the cookie
- [ ] `POST /auth/login` — verify hash, create session
- [ ] `POST /auth/logout` — delete the session row, clear the cookie
- [ ] Session-cookie plumbing — `httpOnly` / `Secure` / `SameSite=Lax`; read + attach the user per request
- [ ] Auth guard for protected routes

**Profile**
- [ ] `GET /me` — profile + household summary (null until B7)
- [ ] `PATCH /me` — validate and persist changed fields

**Maintenance calories**
- [ ] Mifflin–St Jeor as a pure function in `packages/api`
- [ ] Unit tests against the worked examples in [`05-scoring.md`](05-scoring.md)
- [ ] Write `maintenance_kcal` on onboarding completion
- [ ] Recompute `maintenance_kcal` on any energy-field change in `PATCH /me`

**Cutover**
- [ ] Retire the MSW auth + profile handlers
- [ ] Run the F1 screens against the real API unchanged

*Done when: the F1 flow runs against the real backend.*

## B2 — Extraction service

*Goal: real text → validated structured items via Gemini.*

**Provider adapter**
- [ ] Define the `LlmProvider` interface — one `extract(text, slot)` returning validated items
- [ ] Gemini adapter — `@google/genai` client, `GEMINI_API_KEY` from config
- [ ] Configure the Gemini call for JSON mode with a response schema
- [ ] Select the adapter from `LLM_PROVIDER` / `LLM_MODEL`

**Prompt**
- [ ] Write the extraction prompt, versioned as `PROMPT_VERSION`
- [ ] Encode the Ireland adult-portion assumptions and English-only scope in the prompt

**Validation**
- [ ] JSON-schema validator for the extraction response
- [ ] One retry on invalid output (`LLM_MAX_RETRIES`)
- [ ] Clean error on repeated failure, preserving the user's text

**Endpoint**
- [ ] `POST /entries/parse` — call the adapter, return items only; no DB, no macros, no persistence

**Tests**
- [ ] Contract test with a stubbed adapter — valid response
- [ ] Contract test — malformed response → retry → clean error

*Done when: a typed meal returns schema-valid structured items with assumed portions.*

## B3 — Nutrition resolution

*Goal: a real meal comes back with numbers, and re-parsing resolves from cache.*

**Foods cache**
- [ ] Migration: `foods` (incl. `normalised_name`, `food_group`)
- [ ] Name-normalisation function — lowercase, trim, strip punctuation, collapse whitespace
- [ ] Cache lookup by `normalised_name`

**External sources (one at a time)**
- [ ] Open Food Facts client + mapping to the `foods` shape
- [ ] USDA FoodData Central client + mapping
- [ ] USDA rate-limit guard (`USDA_RATE_LIMIT_PER_HOUR`)
- [ ] LLM macro-fallback path via the provider adapter — flags `estimated`, `nova_source = llm`

**Pipeline**
- [ ] Compose the ladder — cache → OFF → USDA → LLM, stopping at the first hit
- [ ] Write-through — persist every external hit to `foods`
- [ ] Fall-through on any source error / timeout / limit
- [ ] Household-unit → `g` / `ml` conversion before applying macros
- [ ] Scale per-100g values to the resolved quantity

**Wire-up**
- [ ] `POST /entries/parse` now returns fully resolved items
- [ ] Retire the MSW parse handler

**Tests**
- [ ] Integration test — cache hit
- [ ] Integration test — OFF hit with write-through
- [ ] Integration test — OFF down → USDA
- [ ] Integration test — all sources fail → LLM fallback flagged

*Done when: the same meal returns real numbers, and the second parse resolves locally.*

> **Then dogfood real parsing for several days before B5** — fix the prompt,
> portion, and matching problems that real use surfaces.

## B4 — Entries persistence

*Goal: the F3 daily loop runs unchanged against the real API.*

**Migrations**
- [ ] Migration: `entries` (incl. `source`, `copied_from_entry_id`, `raw_llm_response`, `prompt_version`)
- [ ] Migration: `entry_items`
- [ ] Indexes — `entries(user_id, date)`, `entry_items(entry_id)`, `entry_items(food_id)`

**Endpoints (one at a time)**
- [ ] `POST /entries` — persist entry + items in a transaction; derive `date` from the user's timezone
- [ ] Store `raw_llm_response` + `prompt_version` when text was parsed
- [ ] `GET /entries?date=` — entries + items + day total
- [ ] `PATCH /entries/:id` — slot / date / logged_at / items (recompute hook stubbed until B6)
- [ ] `DELETE /entries/:id` — cascade to items

**Suggestions**
- [ ] `GET /entries/suggestions?slot=` — own recent (`SUGGESTIONS_RECENT_LOOKBACK_DAYS`) + frequent
- [ ] Cap at `SUGGESTIONS_MAX`

**Cutover**
- [ ] Retire the MSW entries + suggestions handlers
- [ ] Run the F3 loop against the real API

*Done when: pick slot → type → confirm → save → day view, against the real API.*

## B5 — Scoring engine

*Goal: a day's inputs produce an index that its own values explain.*

- [ ] Verify every scoring constant is in the config module — no inline literals
- [ ] Pure function: calorie component (symmetric band)
- [ ] Unit tests: calorie component — inside band, taper, at/over the zero point, under-eating symmetry
- [ ] Pure function: NOVA subscore — calorie-weighted average of the group map
- [ ] Unit tests: NOVA subscore — mixed groups, `llm`-sourced items included
- [ ] Pure function: `nova_confidence` — database-classified calorie share
- [ ] Pure function: variety subscore over a 14-day window — distinct foods + groups
- [ ] Unit tests: variety subscore — thresholds, group weighting
- [ ] Pure function: the pre-14-day path — `quality = nova_subscore`, `variety = null`
- [ ] Pure function: the index — weighted sum, rounded
- [ ] Pure function: the complete-day rule — `≥ COMPLETE_MIN_SLOTS` slots and `≥ COMPLETE_MIN_KCAL_RATIO × maintenance`
- [ ] Unit tests: index + complete-day, matching the worked examples in `05-scoring.md`

*Done when: a single day can be scored purely from its inputs.*

## B6 — daily_scores + recompute

*Goal: editing a 3-day-old entry correctly rewrites that day and the next 13.*

**Storage**
- [ ] Migration: `daily_scores` (components + raw inputs + `maintenance_kcal_at_time`), unique on `(user_id, date)`
- [ ] "Compute one day" function — gather inputs, run the engine, upsert the row

**Recompute**
- [ ] Define the `ScoreRecomputer` interface
- [ ] Synchronous implementation — recompute `date` … `date + 13`
- [ ] Efficient 14-day entry-window query for the variety input
- [ ] Wire recompute into `POST /entries`
- [ ] Wire recompute into `PATCH /entries/:id` — old date and new date, each + 13
- [ ] Wire recompute into `DELETE /entries/:id`
- [ ] Wire recompute into `PATCH /me` on an energy-field change

**Score endpoints**
- [ ] `GET /scores/day?date=` — the row + per-item breakdown
- [ ] `GET /scores/week?start=` — 7 days, average over complete days, best / worst
- [ ] `GET /scores/month?month=` — per-day indexes, component averages, ultra-processed share
- [ ] Comparison fields only when two full comparable periods with enough complete days exist

**Backfill & cutover**
- [ ] One-off backfill of `daily_scores` for the dogfood entries
- [ ] Retire the MSW score handlers

**Tests**
- [ ] Integration test — create an entry → the day + next 13 recompute
- [ ] Integration test — edit a 3-day-old entry → correct cascade
- [ ] Integration test — delete → cascade
- [ ] Integration test — `PATCH /me` weight change → affected days re-scored

*Done when: the cascade holds and the history screens run against the real API.*

## B7 — Households

*Goal: the F6 flow runs against the real API and isolation holds.*

**Migrations**
- [ ] Migration: `households`
- [ ] Migration: `household_members` (unique `user_id`)
- [ ] Migration: `household_invites` (unique `(household_id, email)` while pending)

**Membership endpoints (one at a time)**
- [ ] `POST /household` — create, caller = owner + first member
- [ ] `GET /household` — household + members (names + join dates only)
- [ ] `PATCH /household` — rename, owner only
- [ ] `POST /household/invites` — owner only; reject past `HOUSEHOLD_MAX_MEMBERS`
- [ ] `GET /household/invites` — owner's outstanding / caller's addressed
- [ ] `DELETE /household/invites/:id` — owner revokes
- [ ] `POST /household/invites/:id/accept` — join; require `leave_current` if already in one
- [ ] `POST /household/invites/:id/decline`
- [ ] `POST /household/leave` — plain member path
- [ ] `POST /household/leave` — owner path: transfer to the oldest member; delete the household if last
- [ ] `DELETE /household/members/:user_id` — owner removes a member

**Suggestions**
- [ ] Extend `GET /entries/suggestions` with household members' meals within `SUGGESTIONS_HOUSEHOLD_LOOKBACK_DAYS`
- [ ] Attach `logged_by` + `logged_at`; merge-rank with own suggestions under `SUGGESTIONS_MAX`

**Isolation**
- [ ] Audit every household route — no totals, index, or trends of another member
- [ ] Retire the MSW household handlers

**Tests**
- [ ] Integration test — create → invite → accept → both see each other's suggestions
- [ ] Integration test — a member cannot read another's `GET /entries?date=` or `GET /scores/*`
- [ ] Integration test — owner leaves → ownership moves to the oldest member
- [ ] Integration test — membership cap enforced

*Done when: one member logs a dinner, another adjusts it from a suggestion and saves it as their own — and neither can see the other's numbers.*

## B8 — Reset, deletion, hard-rules pass

*Goal: every hard rule has a passing test; reset and deletion work end to end.*

**Password reset**
- [ ] Reset-token storage — single-use, short-lived
- [ ] `POST /auth/reset` — always 204; issue a token only if the email exists
- [ ] `POST /auth/reset/confirm` — set the new hash, delete all of the user's sessions

**Account deletion**
- [ ] Account-deletion endpoint — remove the user's rows in dependency order
- [ ] Apply the household ownership-transfer rule on deletion
- [ ] Leave other members' copied entries intact

**Hard-rules tests (one per rule in [`14-security-privacy.md`](14-security-privacy.md))**
- [ ] Calories rounded to 50 in every response the UI renders
- [ ] No endpoint returns another member's totals / index / trends
- [ ] A copied entry has no live link to its source
- [ ] `POST /entries/parse` never writes to the DB
- [ ] `GEMINI_API_KEY` / `USDA_FDC_API_KEY` never appear in a response or the client bundle
- [ ] The calorie component is symmetric about maintenance
- [ ] Every `daily_scores` row is explainable from its own stored values

**Hardening**
- [ ] Rate-limit `POST /entries/parse`

*Done when: the hard-rules suite is green and both flows complete.*

## B9 — Cutover & pre-launch

*Goal: the app runs on real infrastructure for a household, ready for use.*

**Build**
- [ ] Confirm no MSW handler is active in a production build
- [ ] Keep MSW wired for dev + tests only

**End-to-end checks on staging (one per flow)**
- [ ] Sign up
- [ ] Onboarding + maintenance figure
- [ ] Log a meal via parse
- [ ] Quick re-log
- [ ] View day + index + breakdown
- [ ] Week + month views
- [ ] Create household, invite, accept
- [ ] Log from a household suggestion
- [ ] Leave household
- [ ] Password reset
- [ ] Account deletion

**Release**
- [ ] Staging soak period
- [ ] Tag a release and verify the production deploy

**Legal & naming**
- [ ] Privacy policy + terms — Irish / GDPR, noting the Gemini free-tier processing
- [ ] Domain availability check for "Platewise"
- [ ] Trademark clearance for "Platewise"

*Done when: the app is complete for a household, every hard rule tested, and running in production.*
