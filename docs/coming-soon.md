# Coming soon — ideas not in v1

Nothing here is scheduled, designed, or committed. This file exists so ideas are
not lost. It has **no bearing on the v1 build** — the numbered `docs/` files and
[`10-implementation-plan.md`](10-implementation-plan.md) are what is actually
being built. An item moves into the numbered spec (and is deleted here) only once
it is agreed and scoped.

---

## Join a household by QR code

**Idea.** Let a household member display a QR code in the app; someone else scans
it to join the household, instead of the owner typing their email and the
invitee hunting for the invite. The QR encodes a short-lived, single-household
join token.

**Why.** People who live together are usually in the same room when they set this
up. Scanning is faster than typing an email address and removes the "go find the
pending invite" step.

**Sketch.**

- Owner taps *Add by QR* in household settings → `POST /household/invites/qr`
  mints a random token, tied to that household, short-lived (e.g. 10 minutes),
  revocable → the app renders it as a QR.
- The other person opens the app, which reads the token. If not signed in, they
  sign up or sign in first, then the token is consumed.
- Consuming the token does exactly what accepting an email invite does:
  `POST /household/join { token }`. Same rules — already in a household requires
  `leave_current: true`; rejected past `HOUSEHOLD_MAX_MEMBERS`.
- Each person still gets their own account, profile, and index. The QR only
  replaces the email step; the household model, membership rules, and the meal
  suggestion feed are unchanged.

**Open questions.**

- Single-use, or reusable until expiry (a family joining one after another)?
- Bind the token to a specific email, or let any signed-in scanner redeem it?
  Open is the point, but a leaked QR then widens the blast radius — mitigated by
  short expiry plus owner revoke.
- In-app camera scanning in a web app needs `getUserMedia` and a JS QR decoder
  and a camera-permission prompt. Simpler alternative: a deep link the OS camera
  opens directly — which needs a PWA install or a real deep-link target, so a
  plain browser tab has nowhere to land.

**Would touch.** `household_invites` (a token-type variant, or a small
`household_join_tokens` table); routes `POST /household/invites/qr` and
`POST /household/join`; two screens — show QR, scan/redeem.

---

## Paid access via Stripe

**Idea.** Require an active paid subscription to use the app, billed through
Stripe. Without one, an account cannot log meals or see scores.

**Why.** Turns Platewise from a private tool into a product, and gives it a
revenue line that could fund moving off the Gemini free tier (removing the
training caveat in [security-privacy.md](13-security-privacy.md)) and any future
paid infrastructure.

**Sketch.**

- Billing is **per household**, paid by the owner. One subscription covers every
  member. A person with no household needs their own subscription to use the app
  solo.
- Stripe Checkout to start a subscription; Stripe Customer Portal for changing
  card, cancelling, and invoices. Stripe webhooks drive the lifecycle — the app
  never decides subscription state itself, it reflects what Stripe reports.
- A cached `status` (`active` / `past_due` / `canceled` / `trialing`) on the
  household (or the user, for solo accounts), updated from webhooks. The API
  auth layer and the frontend both gate on it.
- Pricing in EUR. Stripe Tax for Irish/EU VAT.

**Open questions.**

- Free trial length, and whether a card is required up front.
- What a lapsed subscription does to existing data — read-only access, a grace
  period, then export-only? Data is never deleted for non-payment without
  notice.
- Whether the household owner leaving transfers the Stripe customer too, or the
  subscription must be re-established by the new owner.
- Whether existing (pre-paywall) households are grandfathered.

**Would touch.** A `subscriptions`/billing table (or Stripe as the source of
truth with a cached status column); a Stripe webhook endpoint in `api`; a
paywall check in the auth middleware and the frontend route guard; billing
screens in Settings (start, manage, invoices); config
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`.

---

## Other deferred ideas (noted, not designed)

Carried over from the original scope discussion. Listed so the boundary stays
visible; none has a design yet.

- **Photo entry** — snap the plate instead of typing. The confirm flow is
  already shaped so this can drop in as another way to produce items.
- **Voice entry** — dictate the meal.
- **Barcode scanning** — scan a package; overlaps with the QR camera work above.
- **Weight tracking and trends** — weight as a series rather than a single value.
- **Recipe suggestions and meal planning.**
- **Micronutrients** — fibre, sugar, sodium targets and display.
- **Exercise, water, streaks, gamification.**
- **Offline mode** — real local logging with sync, beyond graceful failure.
- **Non-English UI and food-name understanding.**
- **Any social or public surface.**
