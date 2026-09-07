/**
 * Nutrition-resolution constants. See docs/06-config.md.
 */
export const resolution = {
  /** Strategy for matching an extracted name to a `foods` row. */
  RESOLUTION_MATCH: 'normalised-exact',
  /** Requests per hour per IP allowed by the USDA key; the client stays under this. */
  USDA_RATE_LIMIT_PER_HOUR: 1000,
} as const;
