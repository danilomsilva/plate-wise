# Privacy Policy

**Draft for review — not legal advice. Have a solicitor review before publishing.**

_Last updated: {DATE}_

Platewise ("we", "us") is a meal-logging app for a household. This policy
explains what personal data we process, why, and your rights under the EU
General Data Protection Regulation (GDPR) and the Irish Data Protection Act 2018.

## Who is responsible

The data controller is **{CONTROLLER NAME}**, {CONTROLLER ADDRESS}, Ireland.
Contact: **{PRIVACY EMAIL}**.

We have not appointed a Data Protection Officer; for any privacy question use the
contact address above.

## What we collect

You give us, when you create an account and use the app:

- **Account:** email address, a password (stored only as an argon2id hash, never
  in clear).
- **Profile:** display name, date of birth, sex at birth, height, weight (a
  single current value), activity level, timezone. Date of birth, sex at birth,
  height and weight are used only to compute a maintenance-calorie reference.
- **Meal logs:** the text you type for a meal, the food items and nutrition
  values resolved from it, the meal slot and time.
- **Derived data:** a daily 0–100 quality index and its components.

We do **not** collect payment details, location, contacts, or device
identifiers, and we do not use advertising or third-party analytics trackers.

Some of this data (weight, and what you eat) is **health-related** and is treated
as a special category under Article 9 GDPR.

## Why we process it, and the legal basis

| Purpose | Legal basis |
|---|---|
| Create and secure your account; keep you signed in | Contract (Art. 6(1)(b)) |
| Store your meals and show your daily index and trends | Contract (Art. 6(1)(b)) |
| Process health-related data (weight, meals) to give you the index | Your explicit consent (Art. 9(2)(a)), given when you complete onboarding |
| Send meal text to Google Gemini to structure it (see below) | Contract (Art. 6(1)(b)); explicit consent for any health content you include |
| Keep the service reliable and diagnose errors (Sentry) | Legitimate interests (Art. 6(1)(f)) |
| Meet legal obligations (e.g. respond to a rights request) | Legal obligation (Art. 6(1)(c)) |

You can withdraw consent at any time by deleting your account; this stops all
further processing but does not affect processing already carried out.

## Sharing within a household

If you join a household, the meals you log become visible to the other members
as **suggestions** — the meal content, who logged it, and when. Nothing else is
shared: your totals, maintenance figure, daily index and trends are never shown
to, combined with, or exposed to other members. There is no per-meal opt-out;
leaving the household ends the sharing.

## Sending meal text to Google Gemini

To turn your free-text meal into structured items we send **only the meal text
and the meal slot** (e.g. "dinner") to the Google Gemini API. We do not send your
name, email, profile fields, scores, or any other entry.

Google processes this request on infrastructure that **may be located outside the
European Economic Area**. Transfers rely on the Google Cloud / Google APIs
Standard Contractual Clauses.

We currently use the **AI Studio free tier**, under which **Google may use the
request content to improve their products**, including model training. We
minimise what is sent (meal text and slot only) and will move to a paid tier
that excludes training use before wider release. If you do not want your meal
descriptions processed this way, do not use the parsing feature / do not use the
app.

Nutrition lookups also query **Open Food Facts** and the **USDA FoodData
Central** API using the food name only — no personal data.

## Other processors

- **Railway** (hosting and managed Postgres) — EU (Amsterdam) region.
- **Sentry** (error monitoring) — receives error reports which may incidentally
  contain a user id, never meal content or credentials.

We have data-processing agreements with each of these providers.

## Where your data is stored

In the environment's PostgreSQL database, in the **EU (Amsterdam)** region.
Backups are held in the same region.

## How long we keep it

- **Account and logs:** for as long as your account exists.
- **After deletion:** your account, sessions, meals, items, scores and household
  membership are erased immediately. Backups containing the data roll off within
  **{BACKUP RETENTION, e.g. 30}** days.
- **Password-reset tokens:** deleted on use or within {RESET_TOKEN_TTL_MINUTES,
  currently 60} minutes.
- **Error reports (Sentry):** {SENTRY RETENTION, e.g. 90} days.

## Your rights

Under the GDPR you may ask us to:

- **access** the personal data we hold about you;
- **rectify** inaccurate data (you can edit your profile in the app);
- **erase** your data ("right to be forgotten") — the in-app *Delete account*
  action does this immediately;
- **restrict** or **object to** processing;
- receive your data in a **portable** format;
- **withdraw consent** (by deleting your account).

To exercise a right, email **{PRIVACY EMAIL}**. We respond within one month. You
also have the right to complain to the Irish **Data Protection Commission**
(dataprotection.ie).

## Security

Passwords are hashed with argon2id. Sessions are opaque, `httpOnly`, `Secure`,
`SameSite=Lax` cookies. API keys are held server-side only. Traffic is
HTTPS-only. See our engineering notes for detail.

## Children

Platewise is not intended for anyone under **16**. We do not knowingly collect
data from children; if you believe a child has an account, contact us.

## Changes

We will post any change here and update the date above. A material change will be
notified in the app.
