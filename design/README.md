# Design mockups

Source: claude.ai/design project `plate-wise` — `e21ea875-ab65-4784-8c3d-dc4c4e74e8f5`.

These `.dc.html` files are the screen mockups pulled from Claude Design. They are
**reference only** — the app in `packages/web` is built to match them, not
generated from them. The device bezel, `9:41` status bar, and `▪▪▪` in each
mockup are canvas chrome; the app renders the screen content only.

`TOKENS.md` is the distilled design system (palette, type, components) — read it
before building any screen.

## Files

Pulled so far: `Sign In and Sign Up`, `Onboarding`, `Home`.

The rest are pulled into this folder as their screen group is built:
`Add Entry`, `Confirm Entry`, `Day View`, `Trends`, `Settings`,
`Pending Shared Meal`.

## Re-pulling

With design-system access authorized (`/design-login`):

```
DesignSync get_file  projectId=e21ea875-ab65-4784-8c3d-dc4c4e74e8f5  path="<Name>.dc.html"
```
