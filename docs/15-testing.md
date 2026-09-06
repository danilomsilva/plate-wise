# Testing

## What is tested, and how hard

| Area | Approach | Why |
|---|---|---|
| Scoring maths | Pure functions, exhaustive unit tests with worked examples | It is the product, it is all arithmetic, and it will be re-tuned — the tests pin behaviour to [config.md](06-config.md). |
| Recompute cascade | Integration tests over a seeded database | The 14-day window is the easiest thing to get subtly wrong. |
| LLM extraction | Contract tests: fixed sample texts → schema-valid output; malformed-response handling with a stubbed client | The model is never trusted; the validation and retry path must be proven without calling the API. |
| Nutrition resolution | Integration tests with Open Food Facts and USDA stubbed | The fall-through order and the write-through cache must hold when a source errors or rate-limits. |
| API routes | Integration tests against a test database | Auth, authorisation (a user cannot touch another's rows), and the error shape. |
| Household isolation | Integration tests over a seeded household | A member cannot read another member's entries by date, their scores, or their trends — only the suggestion feed (meal content + `display_name` + time). Ownership transfer on owner leave. Membership cap. |
| The hard rules | One explicit test each ([security-privacy.md](14-security-privacy.md)) | They must not regress silently. |
| web components & flows | Rendered against MSW handlers: the confirm screen's local arithmetic, assumed / estimated marks, rounding to 50, the route guard, the parse → confirm → save flow | In Phase 1 this is the whole app; the confirm screen is the highest-traffic surface. |

## Principles

- **Scoring functions take plain inputs and config, and return numbers.** No
  database, no `now()`, no I/O. Everything else composes them.
- **Frontend tests run against the MSW handlers**, not a live API — the same
  handlers used in Phase 1 development. They exercise the contract in
  [09-api.md](09-api.md).
- **External services are always stubbed** — Gemini, Open Food Facts, USDA.
  No test makes a network call.
- **The test database is real Postgres**, the same major version as production,
  created and migrated per run — not an in-memory substitute.
- **A bug fix starts with a failing test** that reproduces it.

## Running

```
npm run test                          # everything
npm run test --workspace=packages/api
npm run test:watch
```

CI runs `lint`, `typecheck`, and `test` on every push. All must pass to merge to
`main`.
