# Security and privacy

## Data held

Per user: email, a password hash, a display name, date of birth, sex at birth,
height, weight, activity level, timezone, and everything they log — meal text,
resolved items, and daily scores. Weight is a single current value, not a
history.

This is personal data, and some of it is health-related. It is stored only in
the environment's Postgres, in the EU (Amsterdam) region.

## Authentication

- Email and password. Passwords are hashed with argon2id and are never stored or
  logged in clear.
- Sessions are opaque ids in an `httpOnly`, `Secure`, `SameSite=Lax` cookie,
  backed by the `sessions` table. No token is readable by JavaScript.
- Logout deletes the session row. Password reset deletes all of the user's
  session rows.
- Reset tokens are single-use, short-lived, and sent only to the registered
  email. `POST /auth/reset` responds identically whether or not the email
  exists.

## Authorisation

Every request resolves to the session's user, and may read or write only that
user's rows. The household routes are the only ones that expose anything about
another user: their `display_name`, and — through the suggestion feed — the
meals they logged in the last few days. Never a total, an index, or a trend.

## Households

- One household per person. The creator is the owner and the only member who can
  invite or remove others; any member can leave. If the owner leaves, ownership
  passes to the oldest remaining member; if they were the last, the household is
  deleted.
- Joining a household makes the member's meals visible to the other members as
  suggestions, and vice versa. This is the only data that crosses between
  members. It cannot be opted out of per meal — leaving the household is the way
  out.
- Scores, totals, maintenance figures, and trends are never shared, combined, or
  exposed across a household.

## The hard rules

From the product, and they must hold in the built system. Each has a dedicated
test ([testing.md](14-testing.md)).

1. **Calories are rounded to the nearest 50 in every user-facing figure.** Raw
   values are never rendered.
2. **No household data leaks beyond meals.** No endpoint returns another
   member's totals, index, or trends, and no combined figure exists anywhere.
   The only cross-member data is the suggestion feed: meal content, the logger's
   `display_name`, and the time.
3. **A copied meal is independent.** An entry created from a re-log or a
   household suggestion has no live link to its source; editing or deleting
   either never affects the other.
4. **Nothing is saved without confirmation.** `POST /entries/parse` never writes
   to the database.
5. **The Gemini and USDA API keys stay server-side.** They exist only in `api`
   configuration, never in a response or a client bundle.
6. **Under-eating is penalised.** The calorie component is symmetric about
   maintenance.
7. **Every score is explainable** from the components and raw inputs stored on
   its `daily_scores` row.

## Secrets handling

- All secrets are environment variables — set per environment in Railway, or in
  a local `.env`. None are committed.
- `.env` is git-ignored; `.env.example` carries only keys and safe defaults.
- Separate Gemini keys per environment so a leak is contained.

## LLM provider (Google Gemini, free tier)

Meal parsing sends the user's meal text and the slot to the Google Gemini API,
processed on Google infrastructure that may sit outside the EU. Nothing else is
sent — no name, email, profile fields, scores, or other entries.

On the AI Studio free tier, Google may use request content to improve their
products. This is an accepted trade-off for v1; the mitigation is to keep the
payload minimal (meal text and slot only). Moving to a paid Gemini tier or
Vertex AI removes the training use without any code change.

## Account deletion

A user can delete their account from Settings. This removes their `users` row and
every row that references it — sessions, entries, entry items, daily scores, and
their `household_members` row (applying the ownership-transfer rule above if they
were the owner). Invites they sent are removed. Meals other members already
copied from theirs are independent and remain. Foods in the shared cache are not
user-owned and remain.

## Monitoring and logs

Sentry captures errors from `web` and `api`. Meal text and profile fields are not
attached to Sentry events. Request logs record method, path, status, and user id
— never request bodies.
