import { auth } from './auth.js';
import { energy } from './energy.js';
import { households } from './households.js';
import { llm } from './llm.js';
import { presentation } from './presentation.js';
import { resolution } from './resolution.js';
import { scoring } from './scoring.js';

/** Recursively `Object.freeze` a plain object tree. */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

/**
 * The single typed accessor for every tunable constant. Read values by name off
 * this object (`config.scoring.CAL_FULL_BAND`); nothing in the codebase repeats
 * a literal these tables own. Defaults live in docs/06-config.md.
 */
export const config = deepFreeze({
  scoring,
  energy,
  presentation,
  households,
  resolution,
  llm,
  auth,
});

export type Config = typeof config;
