/**
 * Nutrition-resolution constants. See docs/06-config.md and
 * docs/08-nutrition-resolution.md.
 */
export const resolution = {
  /** Strategy for matching an extracted name to a `foods` row. */
  RESOLUTION_MATCH: 'normalised-exact',
  /** Requests per hour per IP allowed by the USDA key; the client stays under this. */
  USDA_RATE_LIMIT_PER_HOUR: 1000,
  /** Per-request timeout for an external nutrition source before falling through. */
  SOURCE_TIMEOUT_MS: 4000,
  /** Household measure → canonical amount, applied before macros are scaled. */
  HOUSEHOLD_UNITS: {
    tsp: { quantity: 5, unit: 'ml' },
    tbsp: { quantity: 15, unit: 'ml' },
    cup: { quantity: 240, unit: 'ml' },
    slice: { quantity: 30, unit: 'g' },
    piece: { quantity: 50, unit: 'g' },
    handful: { quantity: 30, unit: 'g' },
  },
  OFF_BASE_URL: process.env.OFF_BASE_URL ?? 'https://world.openfoodfacts.org',
  USDA_BASE_URL: process.env.USDA_BASE_URL ?? 'https://api.nal.usda.gov/fdc',
} as const;
