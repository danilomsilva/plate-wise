# Platewise — the product

## What it is

A mobile-first web app for a household — one person and the people they live
with. Each person has their own account and their own data. They log what they
eat each day as short pieces of plain text, and the app gives them a single daily
score — the **index** — from 0 to 100 that answers one question: *are we eating
well?*

The index is about health, not weight. There are no weight goals, no calorie
deficits, no targets to hit, and no shaming copy for a bad day.

## Who it is for

A household of any size. One person registers, creates the household, and invites
the others by email; each invitee has their own independent account, profile, and
index. A person belongs to one household at a time.

The household exists for one reason: people who live together usually eat the same
meals. When one person logs a meal, it appears as a **suggestion** for the
others, so the second person does not retype or re-parse the same dinner — they
adjust it and save it as their own.

A household never lets one member see another's totals, index, or trends. What
crosses between members is the meal itself: what was eaten, who logged it, and
when.

## How a day works

1. **Log a meal.** Pick a slot — breakfast, lunch, dinner, or snack — and type
   what was eaten: *"grilled chicken breast, rice and a green salad with olive
   oil"*. The timestamp and date are editable, so logging last night's dinner
   this morning is easy.
2. **Confirm it.** The app reads the text, works out the foods and rough
   portions, looks up the nutrition, and shows one screen: a list of items with
   quantities and calories, a running total rounded to the nearest 50, and clear
   marks on anything it had to assume or estimate. The user adjusts quantities,
   swaps a food, removes or adds an item, and saves. **Nothing is stored until
   the user saves.**
3. **See the score.** Each complete day gets an index. Tapping it opens a
   breakdown: the two halves that make it up, and which foods pushed each half up
   or down.

### Logging from a household member's meal

When another member of the household has recently logged a meal, it shows up in
the add-entry screen alongside the user's own recent and frequent meals, marked
with who logged it and when. Tapping it opens the confirmation screen
pre-filled with that meal's items — **no re-reading of text, no LLM call**. From
there the user:

- changes the quantity of any ingredient, because they ate more or less;
- removes an ingredient they did not have;
- adds something extra they ate — and only that new item is sent for parsing.

On save it becomes the user's own independent entry. There is nothing to accept
or decline; a suggestion that is not used is simply ignored.

Quick re-log works the same way for the user's own past meals.

## What the index means

- **Half of it is calorie adherence.** Full marks when the day's total is within
  10% of the person's estimated maintenance calories, tapering to zero at 40%
  away. Eating too little is penalised exactly as much as eating too much.
- **Half of it is food quality.** That half is mostly about how processed the
  food is (based on NOVA classification), with a smaller part for variety over
  the last 14 days. Variety is not scored until 14 days of history exist, and the
  app says so plainly while that is the case.

Maintenance calories are estimated once from age, sex at birth, height, weight,
and activity level, using the Mifflin–St Jeor equation. They are shown as a
reference line, never as a target.

## Principles

1. **No false precision.** Estimates are estimates. Calories are always rounded
   to the nearest 50 and never shown as if measured.
2. **Every number is explainable.** Anything shown can be opened to see what
   produced it.
3. **Logging is fast.** Five entries a day, every day. A slow flow gets
   abandoned. Reusing a household member's meal is the fastest path of all.
4. **Health, not weight.** No weight goals, no deficit framing, no shame.
5. **Separate data, shared meals.** A household shares meals, never metrics. No
   member ever sees another's totals, index, or trends.

## What v1 is

Accounts and onboarding; households — create, invite, join, leave; logging and
confirming meals; reusing a household member's meal as a suggestion; the daily
index and its breakdown; day, week, and month views. It is English-only and
online-only.
