/**
 * Household and suggestion constants. See docs/06-config.md.
 */
export const households = {
  /** Maximum members in one household, invites included. */
  HOUSEHOLD_MAX_MEMBERS: 8,
  /** How far back the caller's own meals are drawn from for the "recent" suggestions. */
  SUGGESTIONS_RECENT_LOOKBACK_DAYS: 14,
  /** How far back other household members' meals appear as suggestions. */
  SUGGESTIONS_HOUSEHOLD_LOOKBACK_DAYS: 3,
  /** Maximum suggestions returned per slot, across own and household. */
  SUGGESTIONS_MAX: 12,
} as const;
