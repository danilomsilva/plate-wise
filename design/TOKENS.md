# Platewise design system

Distilled from the Claude Design mockups. Warm-sand palette, Helvetica Neue for
UI, IBM Plex Mono for figures only. Implemented as Tailwind v4 `@theme` tokens in
`packages/web/src/index.css`.

## Colour

| Tailwind token | hex | role |
|---|---|---|
| `page` | `#F8F5EE` | screen background |
| `raised` | `#FDFCF7` | cards, inputs, footer action bar |
| `hairline` | `#E4DED1` | default borders |
| `hairline-soft` | `#EAE4D8` | dividers, footer top border |
| `ink` | `#2E2B26` | headings, primary text |
| `ink-quiet` | `#615C54` | body text |
| `ink-muted` | `#8E887C` | captions, hints, meta |
| `ink-faint` | `#A6A093` | placeholder text |
| `icon` | `#6E6862` | glyphs (back arrow) |
| `keypad-tray` | `#EFEAE0` | numeric keypad tray |
| `keypad-key-muted` | `#E9E3D8` | keypad backspace + inactive cell |
| `destructive` | `#A0453A` | irreversible actions only (delete account, unlink) — the design's one reserved colour |
| `ink-hint` | `#BEB7A7` | list chevrons, the unscored-day dash |
| `accent` | `#3F6B52` | primary action, links, selection, band fill |
| `accent-hover` | `#2F5240` | link / button hover |
| `danger` | `#9E3B2E` | form error text (no design token — warm-red fill-in) |

Extra hues seen in specific components (add as needed, not global):
`#7E786D` sub-label, `#BEB7A7` unscored dash / band ticks, `#EFEAE0` numeric
keypad tray, `#E9E3D8` keypad inactive key, `#F0EBE1` / `#F0EBE1` inline
info card.

## Type

- **Sans** (`--font-sans`): `"Helvetica Neue", Helvetica, Arial, sans-serif` — all UI text.
- **Mono** (`--font-mono`): `"IBM Plex Mono", ui-monospace, Menlo, monospace` — **figures only**: dates, cm/kg, kcal, index numeral, food-row calories.
- Screen title: `26px` / `600` / `-0.015em`.
- Section / card heading: `22px` / `600`.
- Body / reason: `15–16px` / `line-height 1.5` / `text-wrap: pretty`.
- Hint, caption: `12–13px`, `ink-muted`.
- Index numeral (Home / breakdown): `44px` / `600` mono; onboarding big figure `52px`; estimate reveal `56px`.

## Radius & shape

- `--radius-field` = `14px` — inputs, buttons, choice cards, callout cards.
- Small chips / keypad keys: `8px`.
- `-webkit-font-smoothing: antialiased` on `body`.

## Components

**Primary button** — `h 52px`, `rounded-field`, `bg-accent`, `text-page`, `17px/600`, centered; hover `bg-accent-hover`; `disabled:opacity-50`. Full-width inside the footer bar.

**Secondary action** — plain text link under the primary button: `h 24px`, centered, `15px`, `ink-quiet` ("I already have an account", "Skip for now").

**Text input** — `bg-raised`, `1px solid hairline` (`1.5px solid accent` when focused/filled), `rounded-field`, `padding 15px 16px`, `16px`, text `ink`, placeholder `ink-faint`. Stack gap `12px`. No visible label in the mockups — placeholder carries the label (keep an `sr-only` `<label>` for a11y).

**Footer action bar** — `border-top 1px solid hairline-soft`, `bg-raised`, `padding 16px 20px 30px`. Holds the primary button (+ optional secondary link, `gap 12px`).

**Screen shell** — full-height column on `bg-page`: header row (`padding 6px 20px 0`) with back arrow `←` (`20px`, `icon`) at left; scrollable `main` (`padding ~24–34px 28px 0`); footer action bar pinned bottom. On desktop, constrain to a phone-ish `max-width` and centre.

**Screen title block** — title (`26/600`), then reason sentence (`mt 12px`, `15px`, `ink-quiet`, `text-wrap: pretty`) stated plainly beside the question — never a tooltip.

**progress.dots** (onboarding) — N fixed `6px` round dots, `gap 6px`; current = `accent`, rest = `hairline`. No bar, no "step X of Y".

**choice.card** (onboarding) — options in a row, `gap 12px`; selected = `1.5px accent` border + `ink` text `600`; unselected = `1px hairline` border + `ink-quiet` text `400`.

**input.slider** (activity level) — `6px` track `hairline-soft`, `accent` fill, `18px` thumb with `3px page` ring + soft shadow; live label above, fixed tick labels below in `ink-faint` `11px`.

**callout.reassurance** — `bg-raised` card, `hairline` border (no accent), plain prose. Used for sensitive fields (weight) and "what's shared".

**band.index** (Home) — `8px` track `hairline-soft`, `4px` radius, `accent` fill from the left. Higher = better, no centre mark.

**band.reference** (Home / breakdown) — centred `8px` track; ±10% target zone bordered `hairline`; centre tick + zone edges `#BEB7A7`; `16px` `accent` pill marker that can sit left (under) or right (over). Same colour either side — no reward for eating low.

**surface.accent-edge** — `3px` left border in `accent` on an otherwise quiet card. Reserved for a pending shared meal on Home.

**state.unscored** — em-dash `—` in `#BEB7A7` in place of the index numeral for incomplete days. Never a `0`.

## Notes carried forward

- Onboarding is 7 steps in the mockup (DOB → sex → height → weight → activity+timezone → **estimate reveal** → **partner invite (optional)**). Step 7 "partner invite" predates the household model — reconcile in the onboarding + household groups (likely drop the invite step; households are managed in Settings / F6).
- Height & weight use an in-screen numeric keypad, not the OS keyboard.
