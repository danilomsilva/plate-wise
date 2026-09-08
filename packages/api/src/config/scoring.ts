/**
 * Scoring constants. Defaults and their meanings are documented in
 * docs/06-config.md — that doc is the single home for the numbers; this file
 * mirrors them for the code. Nothing outside this module hard-codes these.
 */
export const scoring = {
  // Calorie component
  /** Relative distance from maintenance within which the calorie component is 100. */
  CAL_FULL_BAND: 0.1,
  /** Relative distance at and beyond which the calorie component is 0. */
  CAL_ZERO_BAND: 0.4,

  // Quality component
  /** Weight of the NOVA subscore within the quality component. */
  QUALITY_NOVA_WEIGHT: 0.7,
  /** Weight of the variety subscore within the quality component. */
  QUALITY_VARIETY_WEIGHT: 0.3,
  /** Per-group contribution to the NOVA subscore, keyed by NOVA group (1–4). */
  NOVA_SCORE_MAP: { 1: 100, 2: 75, 3: 40, 4: 0 },
  /** At or below this share of database-classified calories, the day is flagged low-confidence. */
  NOVA_CONFIDENCE_LOW: 0.5,

  // Variety subscore
  /** Length of the rolling window, and the history required before variety is scored at all. */
  VARIETY_WINDOW_DAYS: 14,
  /** Distinct foods in the window that earn full marks on food count. */
  VARIETY_FOODS_TARGET: 30,
  /** Distinct food groups in the window that earn full marks on group coverage. */
  VARIETY_GROUPS_TARGET: 8,
  /** Weight of the food-count score within the variety subscore. */
  VARIETY_FOOD_WEIGHT: 0.4,
  /** Weight of the group-coverage score within the variety subscore. */
  VARIETY_GROUP_WEIGHT: 0.6,

  // Index and completeness
  /** Weight of the calorie component in the index. */
  INDEX_CALORIE_WEIGHT: 0.5,
  /** Weight of the quality component in the index. */
  INDEX_QUALITY_WEIGHT: 0.5,
  /** Distinct slots that must have entries for a day to count as complete. */
  COMPLETE_MIN_SLOTS: 2,
  /** Fraction of maintenance the day's total must reach to count as complete. */
  COMPLETE_MIN_KCAL_RATIO: 0.5,

  // Recompute and comparisons
  /** Days a change cascades forward, because variety reads a trailing window. */
  RECOMPUTE_FORWARD_DAYS: 14,
  /** Complete days each 7-day period needs before a week-over-week comparison is shown. */
  COMPARISON_MIN_COMPLETE_WEEK: 5,
  /** Complete days each month needs before a month-over-month comparison is shown. */
  COMPARISON_MIN_COMPLETE_MONTH: 18,
} as const;
