# Configuration constants

Every value the scoring and resolution logic depends on that is expected to be
tuned against real data. All of it is read through one module in `packages/api`
(`src/config/`), imported by name (`KCAL_ROUNDING` is defined in
`packages/shared` and re-exported there so the web app shares it). No literal
from these tables appears anywhere else in the code, and no other document
restates a default — formulas in [scoring.md](05-scoring.md) reference these
names.

## Scoring — calorie component

| Name | Default | Meaning |
|---|---|---|
| `CAL_FULL_BAND` | `0.10` | Relative distance from maintenance within which the calorie component is 100. |
| `CAL_ZERO_BAND` | `0.40` | Relative distance at and beyond which the calorie component is 0. |

## Scoring — quality component

| Name | Default | Meaning |
|---|---|---|
| `QUALITY_NOVA_WEIGHT` | `0.7` | Weight of the NOVA subscore within the quality component. |
| `QUALITY_VARIETY_WEIGHT` | `0.3` | Weight of the variety subscore within the quality component. |
| `NOVA_SCORE_MAP` | `{1: 100, 2: 75, 3: 40, 4: 0}` | Per-group contribution to the NOVA subscore. |
| `NOVA_CONFIDENCE_LOW` | `0.5` | At or below this share of database-classified calories, the day is flagged low-confidence in the UI. |

## Scoring — variety subscore

| Name | Default | Meaning |
|---|---|---|
| `VARIETY_WINDOW_DAYS` | `14` | Length of the rolling window, and the history required before variety is scored at all. |
| `VARIETY_FOODS_TARGET` | `30` | Distinct foods in the window that earn full marks on food count. |
| `VARIETY_GROUPS_TARGET` | `8` | Distinct food groups in the window that earn full marks on group coverage. |
| `VARIETY_FOOD_WEIGHT` | `0.4` | Weight of the food-count score within the variety subscore. |
| `VARIETY_GROUP_WEIGHT` | `0.6` | Weight of the group-coverage score within the variety subscore. |

## Scoring — index and completeness

| Name | Default | Meaning |
|---|---|---|
| `INDEX_CALORIE_WEIGHT` | `0.5` | Weight of the calorie component in the index. |
| `INDEX_QUALITY_WEIGHT` | `0.5` | Weight of the quality component in the index. |
| `COMPLETE_MIN_SLOTS` | `2` | Distinct slots that must have entries for a day to count as complete. |
| `COMPLETE_MIN_KCAL_RATIO` | `0.5` | Fraction of maintenance the day's total must reach to count as complete. |
| `RECOMPUTE_FORWARD_DAYS` | `14` | Days a change cascades forward (the scored day plus 13), because variety reads a trailing window. |
| `COMPARISON_MIN_COMPLETE_WEEK` | `5` | Complete days each 7-day period needs before a week-over-week comparison is shown. |
| `COMPARISON_MIN_COMPLETE_MONTH` | `18` | Complete days each month needs before a month-over-month comparison is shown. |

## Energy equation

| Name | Default | Meaning |
|---|---|---|
| `ACTIVITY_FACTORS` | `sedentary 1.2, light 1.375, moderate 1.55, active 1.725, very_active 1.9` | Multiplier applied to BMR. |

## Presentation

| Name | Default | Meaning |
|---|---|---|
| `KCAL_ROUNDING` | `50` | Every calorie figure shown to a user is rounded to a multiple of this. Defined in `packages/shared` so the web app rounds by the same value; re-exported through `config.presentation`. |

## Households and suggestions

| Name | Default | Meaning |
|---|---|---|
| `HOUSEHOLD_MAX_MEMBERS` | `8` | Maximum members in one household, invites included. |
| `SUGGESTIONS_RECENT_LOOKBACK_DAYS` | `14` | How far back the caller's own meals are drawn from for the "recent" suggestions. |
| `SUGGESTIONS_HOUSEHOLD_LOOKBACK_DAYS` | `3` | How far back other household members' meals appear as suggestions. |
| `SUGGESTIONS_MAX` | `12` | Maximum suggestions returned per slot, across own and household. |

## Nutrition resolution

| Name | Default | Meaning |
|---|---|---|
| `RESOLUTION_MATCH` | `normalised-exact` | Strategy for matching an extracted name to a `foods` row. |
| `USDA_RATE_LIMIT_PER_HOUR` | `1000` | Requests per hour per IP allowed by the USDA key; the client stays under this. |
| `SOURCE_TIMEOUT_MS` | `4000` | Per-request timeout for an external nutrition source before falling through. |
| `HOUSEHOLD_UNITS` | `tsp 5 ml, tbsp 15 ml, cup 240 ml, slice 30 g, piece 50 g, handful 30 g` | Household measure → canonical amount, applied before macros are scaled. |

## LLM

| Name | Default | Meaning |
|---|---|---|
| `LLM_PROVIDER` | `gemini` | Which provider adapter the extraction service uses. |
| `LLM_MODEL` | `gemini-3.5-flash-lite` | Model used for extraction and for macro fallback. Lite tier — the free quota is small. |
| `LLM_MAX_RETRIES` | `1` | Re-attempts on a malformed extraction response before a clean error is returned. |
| `PROMPT_VERSION` | `v1` | Current extraction prompt version; written onto every entry. |

## Authentication

| Name | Default | Meaning |
|---|---|---|
| `SESSION_TTL_DAYS` | `30` | Session lifetime from creation; also the session cookie's `Max-Age`. |
| `SESSION_LAST_SEEN_THROTTLE_MINUTES` | `5` | Minimum staleness before a request rewrites its session's `last_seen_at`; avoids a write on every request. |
| `ARGON2` | `memoryCost 19456 KiB, timeCost 2, parallelism 1` | argon2id parameters for password hashing (OWASP low-memory profile). |
| `RESET_TOKEN_TTL_MINUTES` | `60` | Password-reset token lifetime; single-use, issued only if the email exists. |
| `PARSE_RATE_PER_MINUTE` | `20` | `POST /entries/parse` calls allowed per session per minute. |
