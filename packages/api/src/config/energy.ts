import type { ActivityLevel } from '@platewise/shared';

/**
 * Energy-equation constants. See docs/06-config.md.
 */
export const energy = {
  /** Multiplier applied to BMR, by activity level. */
  ACTIVITY_FACTORS: {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  } satisfies Record<ActivityLevel, number>,
} as const;
