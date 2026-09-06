# Nutrition resolution

The second stage of parsing: each extracted item becomes concrete numbers —
per-100g macros, a NOVA group, and a food group — scaled to the resolved
quantity.

## The ladder

Per item, stop at the first hit.

```mermaid
flowchart TD
  S["extracted item"] --> C{"foods cache<br/>normalised-exact match?"}
  C -->|hit| DONE["scale to quantity → resolved item"]
  C -->|miss| OFF{"Open Food Facts?"}
  OFF -->|hit| W["write to foods"] --> DONE
  OFF -->|miss / error| USDA{"USDA FoodData Central?"}
  USDA -->|hit| W
  USDA -->|miss / error| LLM["LLM fallback:<br/>estimated = true, nova_source = llm"]
  LLM --> W
```

1. **Local `foods` cache.** `RESOLUTION_MATCH` (normalised-exact: lowercase,
   trim, strip punctuation, collapse whitespace) against `foods.normalised_name`.
   Always tried first.
2. **Open Food Facts.** Free, open, strong European and branded coverage,
   carries NOVA directly.
3. **USDA FoodData Central.** Free with a data.gov key,
   `USDA_RATE_LIMIT_PER_HOUR` (1000) requests/hour per IP. Better for generic and
   raw ingredients.
4. **LLM fallback.** The model supplies estimated per-100g macros. The item is
   marked `estimated = true` and `nova_source = llm`, using `nova_hint` and
   `food_group_hint` from extraction.

## Write-through cache

Every external hit (steps 2–4) is written to `foods` before returning, so the
next occurrence of that food resolves locally at step 1. LLM-estimated foods are
stored with `source = llm` and no `external_id`.

## NOVA and food group

- NOVA group comes from Open Food Facts when present. From USDA it is usually
  absent; from the LLM it is `nova_hint`. `entry_items.nova_source` records
  `database` or `llm` per item and feeds `nova_confidence` on the day.
- `food_group` is one of the ten in the [glossary](02-glossary.md). Taken from the
  source where available, otherwise `food_group_hint`, otherwise `other`.

## Units

Household units from extraction are converted to `g` or `ml` server-side before
macros are applied. `entry_items` always stores a canonical unit.

## Failure handling

A source being rate-limited, erroring, or timing out means falling through to the
next source. It never fails the parse. If every source fails for an item, it
resolves as an LLM fallback; if that also fails, the item is returned with zero
macros and `estimated = true` so the user can correct it on the confirm screen.

## Copied meals

Items carried in from a re-logged or household-suggested meal are already
resolved and are **not** re-resolved — their stored macros, NOVA group, and food
group come across unchanged. Only items the user newly adds go through the ladder
above.

## Rounding

Resolution works in exact numbers. Rounding to `KCAL_ROUNDING` (50) happens only
at display time, never in stored values.
