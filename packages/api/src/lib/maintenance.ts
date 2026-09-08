import type { ActivityLevel, Sex } from '@platewise/shared';
import { config } from '../config/index.js';

/** Whole years elapsed from `dateOfBirth` (YYYY-MM-DD) to `asOf`. */
export function ageInYears(dateOfBirth: string, asOf: Date): number {
  const dob = new Date(`${dateOfBirth}T00:00:00Z`);
  let age = asOf.getUTCFullYear() - dob.getUTCFullYear();
  const monthDelta = asOf.getUTCMonth() - dob.getUTCMonth();
  if (monthDelta < 0 || (monthDelta === 0 && asOf.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export interface MaintenanceInput {
  sexAtBirth: Sex;
  heightCm: number;
  weightKg: number;
  ageYears: number;
  activityLevel: ActivityLevel;
}

/**
 * Mifflin–St Jeor maintenance calories — see docs/05-scoring.md §1.
 * Pure: no I/O, no `now()`. The caller resolves `ageYears` (via `ageInYears`).
 */
export function maintenanceKcal(input: MaintenanceInput): number {
  const { sexAtBirth, heightCm, weightKg, ageYears, activityLevel } = input;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  const bmr = sexAtBirth === 'male' ? base + 5 : base - 161;
  return Math.round(bmr * config.energy.ACTIVITY_FACTORS[activityLevel]);
}
