import { config } from '../config/index.js';

export interface Canonical {
  quantity: number;
  unit: 'g' | 'ml';
}

const HOUSEHOLD = config.resolution.HOUSEHOLD_UNITS as Record<
  string,
  { quantity: number; unit: 'g' | 'ml' }
>;

/**
 * Extraction may return a household measure (`tbsp`, `slice`, …). Convert to a
 * canonical `g` / `ml` amount before macros are scaled — see
 * docs/08-nutrition-resolution.md "Units". An unrecognised unit is treated as
 * grams so the flow never fails here.
 */
export function toCanonical(quantity: number, unit: string): Canonical {
  const u = unit.trim().toLowerCase().replace(/s$/, '');
  if (u === 'g' || u === 'gram' || u === 'gm') return { quantity, unit: 'g' };
  if (u === 'ml' || u === 'millilitre' || u === 'milliliter') return { quantity, unit: 'ml' };
  const hh = HOUSEHOLD[u];
  if (hh) return { quantity: quantity * hh.quantity, unit: hh.unit };
  return { quantity, unit: 'g' };
}
