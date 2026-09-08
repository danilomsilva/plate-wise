import { describe, expect, it } from 'vitest';
import {
  calorieComponent,
  dayIndex,
  isCompleteDay,
  novaConfidence,
  novaSubscore,
  qualityComponent,
  scoreDay,
  varietySubscore,
  type ScoreItem,
} from './score.js';

const dbItem = (kcal: number, novaGroup: 1 | 2 | 3 | 4): ScoreItem => ({
  kcal,
  novaGroup,
  novaSource: 'database',
});

describe('calorieComponent (§2, symmetric band)', () => {
  it('is 100 inside the full band', () => {
    expect(calorieComponent(2100, 2000)).toBe(100); // d = 0.05
    expect(calorieComponent(1900, 2000)).toBe(100); // under-eating, same
  });

  it('tapers linearly between the bands', () => {
    expect(calorieComponent(2600, 2000)).toBeCloseTo(100 / 3, 6); // d = 0.30 → ~33.33
    expect(calorieComponent(1400, 2000)).toBeCloseTo(100 / 3, 6); // symmetric
  });

  it('is 0 at and beyond the zero band', () => {
    expect(calorieComponent(2800, 2000)).toBe(0); // d = 0.40
    expect(calorieComponent(1100, 2000)).toBe(0); // d = 0.45
  });
});

describe('novaSubscore (§3a)', () => {
  it('is a calorie-weighted mean of the group map', () => {
    expect(novaSubscore([dbItem(500, 1), dbItem(500, 4)])).toBe(50);
    expect(novaSubscore([dbItem(300, 1), dbItem(200, 3)])).toBe(76); // (30000 + 8000) / 500
  });

  it('includes llm-sourced items', () => {
    const items: ScoreItem[] = [
      { kcal: 400, novaGroup: 1, novaSource: 'llm' },
      { kcal: 100, novaGroup: 4, novaSource: 'database' },
    ];
    expect(novaSubscore(items)).toBe(80); // 40000 / 500
  });

  it('is 0 for a day with no calories', () => {
    expect(novaSubscore([])).toBe(0);
  });
});

describe('novaConfidence (§3a)', () => {
  it('is the database-classified calorie share', () => {
    const items: ScoreItem[] = [
      { kcal: 400, novaGroup: 1, novaSource: 'llm' },
      { kcal: 100, novaGroup: 4, novaSource: 'database' },
    ];
    expect(novaConfidence(items)).toBeCloseTo(0.2, 6);
  });
});

describe('varietySubscore (§3b)', () => {
  it('is null before the window is full', () => {
    expect(
      varietySubscore({ hasFullWindow: false, distinctFoods: 40, groupsCovered: 9 }),
    ).toBeNull();
  });

  it('weights group coverage above food count', () => {
    // foods 15/30 → 50, groups 4/8 → 50 ; 0.4·50 + 0.6·50
    expect(varietySubscore({ hasFullWindow: true, distinctFoods: 15, groupsCovered: 4 })).toBe(50);
    // foods 30/30 → 100, groups 2/8 → 25 ; 0.4·100 + 0.6·25 = 55
    expect(varietySubscore({ hasFullWindow: true, distinctFoods: 30, groupsCovered: 2 })).toBe(55);
  });

  it('caps each factor at the target', () => {
    expect(varietySubscore({ hasFullWindow: true, distinctFoods: 60, groupsCovered: 10 })).toBe(
      100,
    );
  });
});

describe('qualityComponent (§3)', () => {
  it('is the NOVA subscore alone before the variety window', () => {
    expect(qualityComponent(82, null)).toBe(82);
  });

  it('blends NOVA and variety once both exist', () => {
    expect(qualityComponent(80, 50)).toBe(71); // 0.7·80 + 0.3·50
  });
});

describe('dayIndex (§4) and isCompleteDay (§5)', () => {
  it('is the rounded weighted sum', () => {
    expect(dayIndex(100, 71)).toBe(86); // round(85.5)
    expect(dayIndex(100, 100)).toBe(100);
    expect(dayIndex(0, 0)).toBe(0);
  });

  it('needs both enough slots and enough calories', () => {
    expect(isCompleteDay(['breakfast', 'dinner'], 1200, 2000)).toBe(true);
    expect(isCompleteDay(['dinner'], 1200, 2000)).toBe(false); // one slot
    expect(isCompleteDay(['breakfast', 'dinner'], 900, 2000)).toBe(false); // < 50%
  });
});

describe('scoreDay (worked day)', () => {
  it('scores a clean pre-window day at 100', () => {
    const s = scoreDay({
      totalKcal: 2100,
      maintenanceKcal: 2000,
      items: [dbItem(1200, 1), dbItem(900, 1)],
      slotsWithEntries: ['breakfast', 'lunch', 'dinner'],
      variety: { hasFullWindow: false, distinctFoods: 6, groupsCovered: 4 },
    });
    expect(s).toMatchObject({
      index: 100,
      calorie_component: 100,
      nova_subscore: 100,
      quality_component: 100,
      variety_subscore: null,
      nova_confidence: 1,
      complete: true,
    });
  });

  it('scores a mixed day from its own values', () => {
    const s = scoreDay({
      totalKcal: 2600, // d = 0.30 → calorie ~33.33
      maintenanceKcal: 2000,
      items: [dbItem(300, 1), dbItem(200, 3)], // nova 76
      slotsWithEntries: ['lunch'],
      variety: { hasFullWindow: true, distinctFoods: 15, groupsCovered: 4 }, // variety 50
    });
    expect(s.calorie_component).toBeCloseTo(100 / 3, 6);
    expect(s.nova_subscore).toBe(76);
    expect(s.variety_subscore).toBe(50);
    expect(s.quality_component).toBeCloseTo(0.7 * 76 + 0.3 * 50, 6); // 68.2
    expect(s.index).toBe(dayIndex(100 / 3, 68.2)); // round(16.667 + 34.1) = 51
    expect(s.complete).toBe(false); // one slot
  });
});
