import { KCAL_ROUNDING } from '@platewise/shared';

/**
 * Presentation constants. See docs/06-config.md. `KCAL_ROUNDING` is defined in
 * `packages/shared` so the web app rounds by the same value; it is re-exported
 * here so API code still reads it off `config.presentation`.
 */
export const presentation = {
  /** Every calorie figure shown to a user is rounded to a multiple of this. */
  KCAL_ROUNDING,
} as const;
