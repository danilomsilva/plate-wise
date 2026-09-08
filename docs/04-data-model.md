# Data model

Entity shapes and the rules they must obey. Column types are indicative; the
Drizzle migrations are the source of truth for exact types. All ids are UUIDs.
All timestamps are stored in UTC (`timestamptz`).

## Overview

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ entries : owns
  users ||--o{ daily_scores : has
  households ||--o{ household_members : has
  households ||--o{ household_invites : has
  users ||--o| household_members : "is"
  users ||--o{ household_invites : "sent by"
  entries ||--|{ entry_items : contains
  entries ||--o{ entries : "copied from"
  foods ||--o{ entry_items : "resolved from"

  users {
    uuid id PK
    text email UK
    text password_hash
    text display_name
    date date_of_birth
    text sex_at_birth
    numeric height_cm
    numeric weight_kg
    text activity_level
    text timezone
    numeric maintenance_kcal
  }
  households {
    uuid id PK
    text name
    uuid owner_user_id FK
    timestamptz created_at
  }
  household_members {
    uuid id PK
    uuid household_id FK
    uuid user_id FK "unique"
    timestamptz joined_at
  }
  household_invites {
    uuid id PK
    uuid household_id FK
    text email
    uuid invited_by FK
    text status
    timestamptz created_at
    timestamptz resolved_at
  }
  entries {
    uuid id PK
    uuid user_id FK
    date date
    text slot
    timestamptz logged_at
    text raw_text
    jsonb raw_llm_response
    text prompt_version
    text source
    uuid copied_from_entry_id
  }
  entry_items {
    uuid id PK
    uuid entry_id FK
    uuid food_id FK
    text name
    numeric quantity
    text unit
    numeric kcal
    int nova_group
    text nova_source
    text food_group
    bool assumed_quantity
    bool estimated
  }
  foods {
    uuid id PK
    text name
    text normalised_name
    text source
    text external_id
    numeric kcal_per_100g
    int nova_group
    text food_group
  }
  daily_scores {
    uuid id PK
    uuid user_id FK
    date date
    int index
    numeric calorie_component
    numeric quality_component
    numeric nova_subscore
    numeric variety_subscore
    int variety_distinct_foods
    int variety_distinct_groups
    numeric total_kcal
    numeric maintenance_kcal_at_time
    bool complete
    numeric nova_confidence
    numeric upf_share
  }
```

## users

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk |
| `email` | text | unique, stored lowercased |
| `password_hash` | text | argon2id |
| `display_name` | text | shown to household members on suggestions; collected at onboarding |
| `created_at` | timestamptz | |
| `date_of_birth` | date | |
| `sex_at_birth` | text | `male` \| `female` — used only by the energy equation |
| `height_cm` | numeric | |
| `weight_kg` | numeric | a single current value, not a series |
| `activity_level` | text | `sedentary` \| `light` \| `moderate` \| `active` \| `very_active` |
| `timezone` | text | IANA name, e.g. `Europe/Dublin` |
| `maintenance_kcal` | numeric | derived; recomputed whenever any field above (except `display_name` and `timezone`) changes |

## sessions

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk; the opaque value carried in the cookie |
| `user_id` | uuid | fk → users |
| `created_at` | timestamptz | |
| `expires_at` | timestamptz | |
| `last_seen_at` | timestamptz | |

Deleted on logout, on password reset (all of the user's sessions), and on account
deletion.

## households

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk |
| `name` | text | a short label, e.g. "Home"; set by the creator, editable by the owner |
| `owner_user_id` | uuid | fk → users; the only member who can invite or remove others |
| `created_at` | timestamptz | |

Rules:
- The owner must also be a member (a `household_members` row).
- If the owner leaves, `owner_user_id` moves to the member with the oldest
  `joined_at`. If they were the last member, the household and its invites are
  deleted.

## household_members

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk |
| `household_id` | uuid | fk → households, cascade delete |
| `user_id` | uuid | fk → users; **unique** — a person is in one household at a time |
| `joined_at` | timestamptz | |

Membership is capped at `HOUSEHOLD_MAX_MEMBERS` ([config.md](06-config.md)). Leaving
deletes the row; it has no effect on entries the member already created from
household suggestions — those are independent.

## household_invites

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk |
| `household_id` | uuid | fk → households, cascade delete |
| `email` | text | the invited address, lowercased |
| `invited_by` | uuid | fk → users; must be the household owner at send time |
| `status` | text | `pending` \| `accepted` \| `declined` \| `revoked` |
| `created_at` | timestamptz | |
| `resolved_at` | timestamptz | null while `pending` |

An invite to an address with no account is valid — it becomes actionable once
that person signs up. Accepting an invite while already in another household
requires leaving the current one first.

## entries

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk |
| `user_id` | uuid | fk → users |
| `date` | date | local calendar date in the user's timezone at write time |
| `slot` | text | `breakfast` \| `lunch` \| `dinner` \| `snack` |
| `logged_at` | timestamptz | the meal time; editable by the user |
| `raw_text` | text | text the user typed; for a copied meal, only the text for any newly added items; empty for a plain re-log |
| `raw_llm_response` | jsonb | the extraction response for whatever text was parsed; null when nothing was parsed (plain re-log, or a copied meal with no added items) |
| `prompt_version` | text | extraction prompt version used, when any text was parsed |
| `source` | text | `typed` \| `repeat` \| `household` |
| `copied_from_entry_id` | uuid | set when `source` is `repeat` or `household`; a provenance note, not a live link |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

`raw_llm_response` is kept for debugging, prompt iteration, and re-resolving items
later when matching improves.

## entry_items

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk |
| `entry_id` | uuid | fk → entries, cascade delete |
| `food_id` | uuid | fk → foods; null if the item was LLM-estimated |
| `name` | text | display name |
| `quantity` | numeric | |
| `unit` | text | canonical unit after conversion: `g` or `ml` |
| `kcal` | numeric | resolved absolute value for this quantity |
| `protein_g` | numeric | |
| `carbs_g` | numeric | |
| `fat_g` | numeric | |
| `nova_group` | int | 1–4 |
| `nova_source` | text | `database` \| `llm` |
| `food_group` | text | one of the ten in the [glossary](02-glossary.md); resolved from the source or the extraction hint |
| `confidence` | numeric | 0–1, from extraction |
| `assumed_quantity` | bool | portion was inferred, not stated |
| `estimated` | bool | macros came from the LLM (no database match) |

Macros are **stored resolved**, not referenced. A later correction to a `foods`
row must not silently rewrite history. When a meal is copied from a suggestion,
its items are copied with their resolved values — the copy does not re-resolve.

## foods

The local nutrition cache. Checked before any external call.

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk |
| `name` | text | canonical display name |
| `normalised_name` | text | lowercased, trimmed, punctuation-stripped, whitespace-collapsed; the match key |
| `source` | text | `off` \| `usda` \| `llm` |
| `external_id` | text | OFF barcode / USDA `fdcId`; null for `llm` |
| `kcal_per_100g` | numeric | |
| `protein_per_100g` | numeric | |
| `carbs_per_100g` | numeric | |
| `fat_per_100g` | numeric | |
| `nova_group` | int | 1–4; may be null when the source does not provide it |
| `food_group` | text | one of the ten in the [glossary](02-glossary.md) |
| `created_at` | timestamptz | |

Every external hit is written here so the second occurrence resolves locally.
Shared across all users; not owned by anyone.

## daily_scores

Materialised: one row per user per day. Recomputed whenever any entry for that
date changes, cascaded 13 days forward ([architecture.md](03-architecture.md)).

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | pk |
| `user_id` | uuid | fk → users |
| `date` | date | |
| `index` | int | 0–100, whole number |
| `calorie_component` | numeric | 0–100 |
| `quality_component` | numeric | 0–100 |
| `nova_subscore` | numeric | 0–100 |
| `variety_subscore` | numeric | 0–100; null while under 14 days of history |
| `variety_distinct_foods` | int | distinct foods in the 14-day window; null with `variety_subscore` |
| `variety_distinct_groups` | int | distinct food groups in the window; null with `variety_subscore` |
| `total_kcal` | numeric | the day's summed intake, unrounded |
| `maintenance_kcal_at_time` | numeric | snapshot of the reference at compute time |
| `complete` | bool | see the complete-day rule in [scoring.md](05-scoring.md) |
| `nova_confidence` | numeric | 0–1 |
| `upf_share` | numeric | 0–1; calorie share from NOVA group 4, for the month view |
| `computed_at` | timestamptz | |

Components and raw inputs are stored — not just `index` — so any past score can be
recomputed and explained from its own row. Scores are strictly per-user; the
household model does not combine or expose them.

## Constraints and indexes

- `users.email` unique.
- `household_members.user_id` unique — one household per person.
- `household_invites` unique on `(household_id, email)` while `status = 'pending'`.
- `daily_scores` unique on `(user_id, date)`.
- `entries` indexed on `(user_id, date)`.
- `entry_items` indexed on `(entry_id)` and `(food_id)`.
- `foods` indexed on `(normalised_name)`.
