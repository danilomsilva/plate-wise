# HTTP API

The contract between `web` and `api`. All paths sit under one base URL. All
request and response bodies are JSON. Types mirror `packages/shared`.

**Frozen at the end of Phase 1.** The MSW handlers in `packages/web/src/mocks/`
implement every route below against the `packages/shared` types. Phase 2 builds
each endpoint to this shape and retires the matching handler; the frontend does
not change. Any change here now is a deliberate contract revision — shared type,
handler (or real route), and this doc move together.

## Conventions

- **Auth:** a session cookie — `httpOnly`, `Secure`, `SameSite=Lax`. Set on
  login and signup, cleared on logout. Every route except the auth routes
  requires it.
- **Authorisation:** a request may read or write only rows owned by the
  session's user. The household routes are the only ones that expose anything
  about another user, and only ever their `display_name` and their recent meals
  — never a total, an index, or a trend.
- **Errors:** non-2xx responses use one shape.
  ```json
  { "error": { "code": "string", "message": "human readable", "details": {} } }
  ```
- **Field names** in request and response bodies are `snake_case`, matching the
  data model.
- **Dates:** `date` parameters and fields are `YYYY-MM-DD`, interpreted in the
  user's profile timezone. Body timestamps are ISO 8601 UTC.
- **Calories:** returned unrounded; the client rounds to `KCAL_ROUNDING` (50)
  for display.
- **Recompute:** any route that writes an entry synchronously recomputes the
  affected date and the following 13 days before responding.

## Health

| Route | Body | Result |
|---|---|---|
| `GET /health` | — | `{ status: "ok" }`. No auth. Used by the client to show API reachability. |

## Auth

| Route | Body | Result |
|---|---|---|
| `POST /auth/signup` | `{ email, password }` | Creates the user, starts a session. Onboarding follows. |
| `POST /auth/login` | `{ email, password }` | Starts a session. |
| `POST /auth/logout` | — | Ends the current session. |
| `POST /auth/reset` | `{ email }` | Always `204`. Sends a reset link only if the email exists. |
| `POST /auth/reset/confirm` | `{ token, password }` | Sets a new password, deletes all of that user's sessions. |

## Profile

| Route | Body | Result |
|---|---|---|
| `GET /me` | — | `{ profile, household }`. `profile` includes `display_name`, `maintenance_kcal`, and `onboarding_complete` (drives the onboarding route guard); `household` is a `HouseholdSummary` or `null`. |
| `PATCH /me` | any of `display_name, date_of_birth, sex_at_birth, height_cm, weight_kg, activity_level, timezone` | Updates the profile. If an energy-equation field changed, recomputes `maintenance_kcal` and re-scores affected days. Returns the updated `{ profile, household }`. |
| `DELETE /me` | — | Deletes the account: the user, their sessions, entries, and household membership (ownership passes to the oldest remaining member, or the household is deleted if they were the last). `204`, clears the cookie. |

## Entries

| Route | Body / query | Result |
|---|---|---|
| `POST /entries/parse` | `{ slot, text }` | Runs extraction + resolution. Returns `{ items }` (resolved items), **unsaved**. Never persists. |
| `POST /entries` | `{ slot, date, logged_at, source, copied_from_entry_id?, raw_text?, items[] }` | Saves the confirmed entry and items. `source` is `typed`, `repeat`, or `household`; `copied_from_entry_id` is set for the latter two. `raw_text` is the text the user typed when new items were parsed; it is stored with the current `prompt_version`. The server sets `date` to the local day of `logged_at` in the user's timezone. Returns the created `Entry` (`201`). Triggers recompute. |
| `GET /entries?date=YYYY-MM-DD` | — | `{ date, entries, total_kcal }` — the caller's entries for that date, each with items. |
| `PATCH /entries/:id` | any of `slot, date, logged_at, items[]` | Updates the entry, returns it. Triggers recompute for the old and new dates and 13 days forward of each. |
| `DELETE /entries/:id` | — | Deletes the entry and items. `204`. Triggers recompute. |
| `GET /entries/suggestions?slot=` | — | Confirm-screen-ready item lists for that slot: the caller's own recent and frequent meals, plus meals other household members logged within `SUGGESTIONS_HOUSEHOLD_LOOKBACK_DAYS`. Each carries `source_entry_id`, and household ones also `logged_by` (display name) and `logged_at`. No LLM call. |

## Scores

| Route | Query | Result |
|---|---|---|
| `GET /scores/day` | `date=YYYY-MM-DD` | `{ score, breakdown }` — the `daily_scores` row plus the per-item NOVA / variety breakdown behind it. |
| `GET /scores/week` | `start=YYYY-MM-DD` | Seven days from `start`: each day's index and `complete` flag, the average over complete days, best and worst complete day. |
| `GET /scores/month` | `month=YYYY-MM` | Per-day indexes (with each day's calorie and quality components and ultra-processed share), the two component averages over complete days, and the average ultra-processed calorie share across the month. |

Comparative figures (`comparison: { previous_average, delta }` on the week and
month responses) are returned only when two full comparable periods with enough
complete days exist. Otherwise the field is omitted — never estimated from a
thin baseline.

## Household

| Route | Body | Result |
|---|---|---|
| `GET /household` | — | The caller's household: `{ household: { id, name, owner_user_id }, members: [{ user_id, display_name, joined_at }], role: "owner" \| "member" }`. `null` if the caller is in no household. Never any member's entries, totals, index, or trends. |
| `POST /household` | `{ name }` | Creates a household with the caller as owner and first member. Fails if the caller is already in one. |
| `PATCH /household` | `{ name }` | Renames the household. Owner only. |
| `POST /household/invites` | `{ email }` | Owner only. Creates a `pending` invite. Rejected past `HOUSEHOLD_MAX_MEMBERS`. |
| `GET /household/invites` | — | `{ outgoing, incoming }`. `outgoing`: the owner's household's `pending` invites (empty for non-owners). `incoming`: `pending` invites addressed to the caller's email. |
| `DELETE /household/invites/:id` | — | Owner revokes a `pending` invite. |
| `POST /household/invites/:id/accept` | `{ leave_current?: boolean }` | Joins the household. If the caller is already in one, requires `leave_current: true`. |
| `POST /household/invites/:id/decline` | — | Marks the invite `declined`. |
| `POST /household/leave` | — | The caller leaves their household. If they are the owner, ownership passes to the member with the oldest `joined_at`; if they were the last member, the household is deleted. |
| `DELETE /household/members/:user_id` | — | Owner removes another member. The removed member's own entries are unaffected. |

A meal logged by any household member reaches the others through
`GET /entries/suggestions` (see [Entries](#entries)). There is no explicit share
call and no accept/decline — an unused suggestion is simply ignored.

## Session lifecycle

```mermaid
sequenceDiagram
  participant W as web
  participant A as api
  W->>A: POST /auth/login
  A-->>W: 200 + Set-Cookie (session id)
  W->>A: GET /me  (cookie sent automatically)
  A->>A: look up session → user
  A-->>W: profile
  W->>A: POST /auth/logout
  A->>A: delete session row
  A-->>W: 204 + cleared cookie
```
