# Scoring

One index per user per day, 0–100. Every constant named here lives in
[config.md](06-config.md); this document is the formulas that use them.

## Composition

```mermaid
flowchart TD
  I["index (0–100, rounded)"]
  I --> C["calorie_component — 50%"]
  I --> Q["quality_component — 50%"]
  Q --> N["nova_subscore — 70% of quality"]
  Q --> V["variety_subscore — 30% of quality"]
  N --> Nw["calorie-weighted mean of item NOVA groups"]
  V --> Vf["distinct foods over 14 days — 40%"]
  V --> Vg["distinct food groups over 14 days — 60%"]
```

Before 14 days of history exist, `variety_subscore` is not computed and
`quality_component = nova_subscore` (see §3b).

## Inputs

For a user and a local date:

- `total_kcal` — sum of `kcal` across every `entry_item` in every `entry` on
  that date.
- `maintenance_kcal_at_time` — the user's `maintenance_kcal`, snapshotted onto
  the score row.
- The day's `entry_item` rows: `kcal`, `nova_group`, `nova_source`.
- The trailing 14 days of `entry_item` rows, for variety.

## 1. Maintenance calories (Mifflin–St Jeor)

Computed from the profile, stored on `users.maintenance_kcal`, recomputed
whenever date of birth, sex at birth, height, weight, or activity level changes.

```
age      = whole years from date_of_birth to today
male:    BMR = 10·weight_kg + 6.25·height_cm − 5·age + 5
female:  BMR = 10·weight_kg + 6.25·height_cm − 5·age − 161
maintenance_kcal = BMR × activity_factor
```

`activity_factor` — `ACTIVITY_FACTORS`:

| activity_level | factor |
|---|---|
| sedentary | 1.2 |
| light | 1.375 |
| moderate | 1.55 |
| active | 1.725 |
| very_active | 1.9 |

## 2. Calorie component — 50% of the index

```
d = |total_kcal − maintenance_kcal_at_time| / maintenance_kcal_at_time

d ≤ CAL_FULL_BAND                    → 100
CAL_FULL_BAND < d < CAL_ZERO_BAND    → 100 × (CAL_ZERO_BAND − d) / (CAL_ZERO_BAND − CAL_FULL_BAND)
d ≥ CAL_ZERO_BAND                    → 0
```

Defaults: `CAL_FULL_BAND` 0.10, `CAL_ZERO_BAND` 0.40.

**Symmetric by design.** Eating under maintenance scores exactly as eating the
same amount over. This follows from "health, not weight" and is not to be given
an asymmetry during implementation.

Worked: maintenance 2000. Total 2100 → `d` 0.05 → **100**. Total 2600 → `d` 0.30
→ 100 × (0.40 − 0.30) / 0.30 → **33**. Total 1100 → `d` 0.45 → **0**.

## 3. Quality component — 50% of the index

```
quality_component = QUALITY_NOVA_WEIGHT × nova_subscore
                  + QUALITY_VARIETY_WEIGHT × variety_subscore
```

Defaults: `QUALITY_NOVA_WEIGHT` 0.7, `QUALITY_VARIETY_WEIGHT` 0.3.

### 3a. NOVA subscore

Each item's NOVA group maps to a value — `NOVA_SCORE_MAP`:

| nova_group | value |
|---|---|
| 1 | 100 |
| 2 | 75 |
| 3 | 40 |
| 4 | 0 |

```
nova_subscore = Σ( item.kcal × NOVA_SCORE_MAP[item.nova_group] ) / Σ( item.kcal )
```

Calorie-weighted, so one biscuit does not cancel a whole dinner. Items with
`nova_source = llm` are included — excluding them would blank out nearly every
home-cooked meal.

```
nova_confidence = Σ( item.kcal where nova_source = 'database' ) / Σ( item.kcal )
```

Surfaced in the UI when it is at or below `NOVA_CONFIDENCE_LOW` (0.5).

### 3b. Variety subscore

Computed over a rolling window of `VARIETY_WINDOW_DAYS` (14) ending on the scored
day.

- `distinct_foods` — count of distinct `food_id` in the window; items with no
  `food_id` fall back to distinct `normalised_name`.
- `groups_covered` — count of distinct `food_group` values present, out of 10.

```
food_score       = min( distinct_foods / VARIETY_FOODS_TARGET, 1 ) × 100
group_score      = min( groups_covered / VARIETY_GROUPS_TARGET, 1 ) × 100
variety_subscore = VARIETY_FOOD_WEIGHT × food_score
                 + VARIETY_GROUP_WEIGHT × group_score
```

Defaults: `VARIETY_FOODS_TARGET` 30, `VARIETY_GROUPS_TARGET` 8,
`VARIETY_FOOD_WEIGHT` 0.4, `VARIETY_GROUP_WEIGHT` 0.6.

Group coverage weighs more: twelve kinds of biscuit is not variety.

**Before `VARIETY_WINDOW_DAYS` of history exist** (calendar days since the
user's first entry), variety is not scored: `quality_component = nova_subscore`,
`variety_subscore` is stored as null, and the UI says so plainly.

## 4. The index

```
index = round( INDEX_CALORIE_WEIGHT × calorie_component
             + INDEX_QUALITY_WEIGHT × quality_component )
```

Defaults: both weights 0.5. Result is a whole number, 0–100.

## 5. Complete days

A day is `complete` when **both** hold:

- entries exist in at least `COMPLETE_MIN_SLOTS` (2) distinct slots, and
- `total_kcal ≥ COMPLETE_MIN_KCAL_RATIO (0.5) × maintenance_kcal_at_time`.

Incomplete days are still scored and shown in the day view, marked incomplete,
and excluded from averages, trends, and comparisons.

## 6. What is stored

Every `daily_scores` row keeps `calorie_component`, `quality_component`,
`nova_subscore`, `variety_subscore`, `total_kcal`, `maintenance_kcal_at_time`,
`complete`, and `nova_confidence` — not just `index` — so any past score can be
explained and recomputed from its own inputs after weights or targets are
retuned.
