import { describe, expect, it } from 'vitest';
import { ageInYears, maintenanceKcal } from './maintenance.js';

describe('ageInYears', () => {
  it('counts whole years, not yet counting an upcoming birthday', () => {
    expect(ageInYears('1990-06-15', new Date('2025-06-14T12:00:00Z'))).toBe(34);
  });

  it('counts the year on the birthday itself', () => {
    expect(ageInYears('1990-06-15', new Date('2025-06-15T00:00:00Z'))).toBe(35);
  });

  it('counts the year once the birthday has passed', () => {
    expect(ageInYears('1990-06-15', new Date('2025-12-01T00:00:00Z'))).toBe(35);
  });
});

describe('maintenanceKcal (Mifflin–St Jeor, docs/05-scoring.md §1)', () => {
  it('female, 65 kg / 170 cm / age 35 / moderate → 2134', () => {
    // BMR = 10·65 + 6.25·170 − 5·35 − 161 = 1376.5 ; ×1.55 = 2133.575
    expect(
      maintenanceKcal({
        sexAtBirth: 'female',
        weightKg: 65,
        heightCm: 170,
        ageYears: 35,
        activityLevel: 'moderate',
      }),
    ).toBe(2134);
  });

  it('male, 80 kg / 178 cm / age 40 / active → 2963', () => {
    // BMR = 10·80 + 6.25·178 − 5·40 + 5 = 1717.5 ; ×1.725 = 2962.6875
    expect(
      maintenanceKcal({
        sexAtBirth: 'male',
        weightKg: 80,
        heightCm: 178,
        ageYears: 40,
        activityLevel: 'active',
      }),
    ).toBe(2963);
  });

  it('female, 60 kg / 165 cm / age 30 / sedentary → 1584', () => {
    // BMR = 10·60 + 6.25·165 − 5·30 − 161 = 1320.25 ; ×1.2 = 1584.3
    expect(
      maintenanceKcal({
        sexAtBirth: 'female',
        weightKg: 60,
        heightCm: 165,
        ageYears: 30,
        activityLevel: 'sedentary',
      }),
    ).toBe(1584);
  });

  it('sex changes only the BMR constant (+5 male / −161 female)', () => {
    const common = { weightKg: 70, heightCm: 175, ageYears: 45, activityLevel: 'light' } as const;
    // base BMR = 700 + 1093.75 − 225 = 1568.75 ; ×1.375
    expect(maintenanceKcal({ ...common, sexAtBirth: 'male' })).toBe(2164); // (1568.75+5)·1.375
    expect(maintenanceKcal({ ...common, sexAtBirth: 'female' })).toBe(1936); // (1568.75−161)·1.375
  });
});
