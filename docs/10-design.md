# Design

The visual system for `packages/web`, and how screens are built to it.

## Source of truth

The design is a Claude Design project — a canvas of screen mockups.

| Where | What it holds |
|---|---|
| `design/*.dc.html` | The mockups, mirrored verbatim from Claude Design. Reference only. |
| `design/TOKENS.md` | The distilled system — every colour, type, radius, and component spec. **The one home for design values.** |
| this doc | How the mockups and tokens map into code. |

Pull a mockup that isn't in `design/` yet with DesignSync `get_file`, project
`e21ea875-ab65-4784-8c3d-dc4c4e74e8f5`.

## Build to match

Screens are **built to match the mockups**, not generated from them. Read
`design/TOKENS.md` before building any screen, then reproduce that screen's
mockup with the shared components below.

**Excluded from every screen:** the device bezel, the `9:41` status bar, and the
`▪▪▪` glyph in the mockups are canvas chrome. The app is a responsive web app —
it renders the screen *content* only, full-viewport on mobile. No fake status
bar, no fake keyboard.

## Tokens in code

The palette and type from `design/TOKENS.md` are implemented once, as Tailwind
v4 `@theme` tokens in `packages/web/src/index.css` — e.g. `bg-page`,
`bg-raised`, `border-hairline`, `text-ink` / `text-ink-quiet` / `text-ink-muted`,
`text-accent`, `text-danger`, `rounded-field`. Never hard-code a design hex in a
component; add a token if one is missing.

- `font-sans` (Helvetica Neue stack) — all UI text.
- `font-mono` (IBM Plex Mono) — **figures only**: dates, cm/kg, kcal, the index
  numeral, food-row calories.

## Icons

Icons come from **Lucide** (`lucide-react`), imported one per file:
`import { ChevronLeft } from 'lucide-react'`. Size and weight via props
(`size={22} strokeWidth={1.8}`), colour via `className` (`text-icon`,
`text-accent`, …) since Lucide renders `currentColor`. Stroke style matches the
mockups' thin line-icons. **No hand-written inline `<svg>`** in app code.

## Shared components

Live in `packages/web/src/components/`. Each maps to a spec in
`design/TOKENS.md`:

| Component | Covers |
|---|---|
| `ScreenLayout` | The mobile screen shell — optional back header + `headerRight` slot, scrollable body, pinned footer action bar; constrained + centred on desktop. |
| `Button` | The primary action button (52px, accent, `rounded-field`). |
| `TextField` | The text input (raised surface, hairline border, `sr-only` label + placeholder). |
| `StepHeading` | A screen title + optional plain-prose reason sentence. |
| `ProgressDots` | Onboarding step dots (6px, current filled). |
| `ChoiceCardGroup` | Single-select card row (radio-group semantics). |
| `NumericKeypad` | The in-screen numeric pad for height / weight (no OS keyboard). |
| `SettingRow` | A settings-list row — label left, value + chevron right, hairline bottom border. |
| `SlotPicker` | The meal-slot title on Add entry — shows the current slot ("Lunch ▾"), taps open a radio-group of the four slots. |
| *(more added as screens need them — slider, reference band, index band)* |

## Screen ↔ mockup map

| App route(s) | Mockup file |
|---|---|
| `/welcome`, `/signin`, `/signup`, `/reset` | `Sign In and Sign Up.dc.html` |
| `/onboarding` | `Onboarding.dc.html` |
| `/` (Home) | `Home.dc.html` |
| Add entry | `Add Entry.dc.html` |
| Confirm entry | `Confirm Entry.dc.html` |
| Day view | `Day View.dc.html` |
| Trends (week / month) | `Trends.dc.html` |
| Settings | `Settings.dc.html` |
| Pending shared meal | `Pending Shared Meal.dc.html` |

## Known drift from the mockups

- The `Onboarding` mockup is 7 steps and its step 7 is a **partner invite** — it
  predates the household model. Households are managed in Settings; the onboarding
  and household build groups reconcile this (likely: keep the estimate reveal,
  drop the invite step).
- The mockups say "partner"; the product is a **household** ([glossary](02-glossary.md)).
