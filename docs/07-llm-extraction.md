# LLM extraction

The first stage of parsing a meal: free text in, structured items out. One job
only. **It does not produce calorie numbers when a database match exists** —
that is [nutrition resolution](08-nutrition-resolution.md).

## Model

Google Gemini API (AI Studio free tier), model `LLM_MODEL` (see
[config.md](06-config.md)), called from `api` only through a provider adapter.
`GEMINI_API_KEY` never leaves
the server. Changing the model is a config change (`LLM_MODEL`); changing
provider is a new adapter behind the same interface — the contract below does
not change.

Gemini's native JSON mode is used: the request carries a response schema and a
JSON response type, so the model returns schema-shaped JSON directly. The
validation step below still runs — the response is never trusted.

## Input

- The user's raw text, unmodified.
- The slot, for portion context.

Nothing else is sent — no name, email, profile fields, or scores. On the
free tier, request content may be used by Google to improve their products, so
the payload is kept minimal; see [security-privacy.md](14-security-privacy.md).

The app is English-only. The prompt does not attempt to handle other languages.

When the user is building on a re-logged or household-suggested meal, the
already-resolved items are reused as-is. Only the text for genuinely new items
the user adds is sent for extraction — never the whole meal again.

## Output schema

Strict JSON. No prose, no markdown fences, no trailing text.

```json
{
  "items": [
    {
      "name": "grilled chicken breast",
      "quantity": 150,
      "unit": "g",
      "quantity_source": "assumed",
      "confidence": 0.82,
      "nova_hint": 1,
      "food_group_hint": "meat"
    }
  ]
}
```

| Field | Type | Meaning |
|---|---|---|
| `name` | string | The food, as a plain English name. |
| `quantity` | number | Amount, in `unit`. |
| `unit` | string | Prefer `g` or `ml`. Household units (`tbsp`, `slice`, `cup`) are allowed where natural and converted server-side. |
| `quantity_source` | `"stated"` \| `"assumed"` | `stated` if the user gave a quantity, `assumed` if inferred. Drives the "assumed" flag. |
| `confidence` | number | 0–1, per item. |
| `nova_hint` | integer 1–4 | The model's NOVA guess. Used only when the database has no value. |
| `food_group_hint` | string | One of the ten food groups. Used only when the database has no value. |

Portion assumptions suit an adult meal in Ireland.

## Validation and retry

The response is parsed and validated against the schema before anything else
happens. The model is never trusted.

```mermaid
flowchart TD
  A["call LLM"] --> B{"valid JSON<br/>and schema?"}
  B -->|yes| C["hand items to resolution"]
  B -->|no| D{"retries left?<br/>(LLM_MAX_RETRIES)"}
  D -->|yes| A
  D -->|no| E["clean error to user;<br/>original text preserved"]
```

## Versioning and traceability

The prompt is small and carries a version string (`PROMPT_VERSION`). Every entry
stores the version it was parsed with (`entries.prompt_version`) and the full
response (`entries.raw_llm_response`), so any past result stays traceable and can
be re-resolved later when matching improves.

## What this stage never does

- Never calls a nutrition database.
- Never produces final calorie or macro numbers for matched foods.
- Never persists anything.
