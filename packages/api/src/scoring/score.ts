import { config } from '../config/index.js';

/**
 * Pure scoring maths — plain inputs plus config in, numbers out. No I/O, no
 * `now()`. Every constant comes from `config.scoring` (docs/05-scoring.md,
 * docs/06-config.md). B6 feeds these from the database and stores the result.
 */

const S = config.scoring;
const clamp = (n: number, lo = 0, hi = 100): number => Math.max(lo, Math.min(hi, n));

export interface ScoreItem {
  kcal: number;
  novaGroup: 1 | 2 | 3 | 4;
  novaSource: 'database' | 'llm';
}

/** §2 — symmetric band around maintenance. */
export function calorieComponent(totalKcal: number, maintenanceKcal: number): number {
  if (maintenanceKcal <= 0) return 0;
  const d = Math.abs(totalKcal - maintenanceKcal) / maintenanceKcal;
  if (d <= S.CAL_FULL_BAND) return 100;
  if (d >= S.CAL_ZERO_BAND) return 0;
  return clamp((100 * (S.CAL_ZERO_BAND - d)) / (S.CAL_ZERO_BAND - S.CAL_FULL_BAND));
}

/** §3a — calorie-weighted mean of the NOVA group map; `llm` items included. */
export function novaSubscore(items: ScoreItem[]): number {
  const totalKcal = items.reduce((s, it) => s + it.kcal, 0);
  if (totalKcal <= 0) return 0;
  const weighted = items.reduce((s, it) => s + it.kcal * S.NOVA_SCORE_MAP[it.novaGroup], 0);
  return clamp(weighted / totalKcal);
}

/** §3a — share of the day's calories whose NOVA group came from a database. */
export function novaConfidence(items: ScoreItem[]): number {
  const totalKcal = items.reduce((s, it) => s + it.kcal, 0);
  if (totalKcal <= 0) return 1;
  const dbKcal = items.reduce((s, it) => s + (it.novaSource === 'database' ? it.kcal : 0), 0);
  return clamp(dbKcal / totalKcal, 0, 1);
}

export interface VarietyWindow {
  /** ≥ `VARIETY_WINDOW_DAYS` calendar days of history since the user's first entry. */
  hasFullWindow: boolean;
  /** Distinct foods over the window (`food_id`, or `normalised_name` when absent). */
  distinctFoods: number;
  /** Distinct `food_group` values present over the window, out of ten. */
  groupsCovered: number;
}

/** §3b — null until the window is full, otherwise a weighted foods/groups score. */
export function varietySubscore(w: VarietyWindow): number | null {
  if (!w.hasFullWindow) return null;
  const foodScore = Math.min(w.distinctFoods / S.VARIETY_FOODS_TARGET, 1) * 100;
  const groupScore = Math.min(w.groupsCovered / S.VARIETY_GROUPS_TARGET, 1) * 100;
  return clamp(S.VARIETY_FOOD_WEIGHT * foodScore + S.VARIETY_GROUP_WEIGHT * groupScore);
}

/** §3 — NOVA + variety, or just NOVA before the variety window is full. */
export function qualityComponent(nova: number, variety: number | null): number {
  if (variety === null) return clamp(nova);
  return clamp(S.QUALITY_NOVA_WEIGHT * nova + S.QUALITY_VARIETY_WEIGHT * variety);
}

/** §4 — the whole-number index. */
export function dayIndex(calorie: number, quality: number): number {
  return clamp(Math.round(S.INDEX_CALORIE_WEIGHT * calorie + S.INDEX_QUALITY_WEIGHT * quality));
}

/** §5 — both the slot count and the calorie floor must be met. */
export function isCompleteDay(
  slotsWithEntries: readonly string[],
  totalKcal: number,
  maintenanceKcal: number,
): boolean {
  const distinctSlots = new Set(slotsWithEntries).size;
  return (
    distinctSlots >= S.COMPLETE_MIN_SLOTS &&
    maintenanceKcal > 0 &&
    totalKcal >= S.COMPLETE_MIN_KCAL_RATIO * maintenanceKcal
  );
}

export interface DayScoreInput {
  totalKcal: number;
  maintenanceKcal: number;
  items: ScoreItem[];
  slotsWithEntries: readonly string[];
  variety: VarietyWindow;
}

export interface DayScore {
  index: number;
  calorie_component: number;
  quality_component: number;
  nova_subscore: number;
  variety_subscore: number | null;
  nova_confidence: number;
  total_kcal: number;
  maintenance_kcal_at_time: number;
  complete: boolean;
}

/** Compose the whole day score from its inputs. Exact components, rounded index. */
export function scoreDay(input: DayScoreInput): DayScore {
  const calorie = calorieComponent(input.totalKcal, input.maintenanceKcal);
  const nova = novaSubscore(input.items);
  const variety = varietySubscore(input.variety);
  const quality = qualityComponent(nova, variety);
  return {
    index: dayIndex(calorie, quality),
    calorie_component: calorie,
    quality_component: quality,
    nova_subscore: nova,
    variety_subscore: variety,
    nova_confidence: novaConfidence(input.items),
    total_kcal: input.totalKcal,
    maintenance_kcal_at_time: input.maintenanceKcal,
    complete: isCompleteDay(input.slotsWithEntries, input.totalKcal, input.maintenanceKcal),
  };
}
