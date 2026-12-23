# Platewise

A mobile-first web app for a household — one person and the people they live with
— to log what they eat and see, each day, whether they are eating well. The
headline output is a single **daily quality index** (0–100), split evenly between
calorie adherence and food quality. It is about health, not weight.

Each person has their own account, profile, and index. A household exists so that
a meal one member logs shows up as a suggestion for the others — adjust the
quantities, save it as your own. Totals, scores, and trends are never shared.

> **Status:** v1 is built, frontend and backend, but not yet released. End-to-end
> checks against the real API and the first production release are still to do;
> see the [implementation plan](docs/11-implementation-plan.md).

## Documentation

The specification lives in [`docs/`](docs/), numbered in reading order:

| # | Document | What it covers |
|---|---|---|
| 01 | [product](docs/01-product.md) | The idea, the daily loop, the principles |
| 02 | [glossary](docs/02-glossary.md) | Shared vocabulary |
| 03 | [architecture](docs/03-architecture.md) | Components, trust boundary, pipelines, recompute |
| 04 | [data-model](docs/04-data-model.md) | Entities, fields, invariants, constraints |
| 05 | [scoring](docs/05-scoring.md) | The full index calculation |
| 06 | [config](docs/06-config.md) | Every tunable constant and its default |
| 07 | [llm-extraction](docs/07-llm-extraction.md) | Turning meal text into structured items |
| 08 | [nutrition-resolution](docs/08-nutrition-resolution.md) | Turning items into numbers |
| 09 | [api](docs/09-api.md) | The HTTP contract between web and api |
| 10 | [design](docs/10-design.md) | The visual system and how screens are built to it |
| 11 | [implementation-plan](docs/11-implementation-plan.md) | The linear build sequence |
| 12 | [development](docs/12-development.md) | Running the project locally |
| 13 | [deployment](docs/13-deployment.md) | Environments and releasing |
| 14 | [security-privacy](docs/14-security-privacy.md) | Data handling and the hard rules |
| 15 | [testing](docs/15-testing.md) | What is tested and how |

Ideas parked for later are in [`docs/coming-soon.md`](docs/coming-soon.md) — not
part of the v1 spec.

[`CLAUDE.md`](CLAUDE.md) holds the working rules for AI-assisted development,
including the settled technical decisions and the "human construction mode" build
approach.

## Stack

| Layer | Choice |
|---|---|
| Repo | Monorepo, npm workspaces — `packages/web`, `packages/api`, `packages/shared` |
| Frontend | Vite + React + TypeScript, React Router, Tailwind |
| Backend | Node + Fastify + TypeScript |
| Database | Postgres + Drizzle ORM |
| Auth | Session cookies, `sessions` table in Postgres |
| LLM | Google Gemini API (`gemini-3.5-flash-lite`), free tier, server-side only |
| Nutrition | Open Food Facts + USDA FoodData Central, cached locally |
| Hosting | Railway (EU), three environments: dev / staging / production |
| Monitoring | Sentry |

## Quick start

Prerequisites and the full local setup are in
[docs/12-development.md](docs/12-development.md).

```
npm install
cp .env.example .env          # fill in the values
docker compose up -d db
npm run db:migrate
npm run dev                   # api on :3000, web on :5173
```

## License

[MIT](LICENSE)
