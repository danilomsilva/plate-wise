import { config } from '../config/index.js';
import type { SourceResult } from './types.js';

interface UsdaNutrient {
  nutrientName?: string;
  unitName?: string;
  value?: number;
}
interface UsdaFood {
  description?: unknown;
  fdcId?: unknown;
  foodNutrients?: UsdaNutrient[];
}

// A sliding one-hour window; stay under the data.gov per-IP allowance.
const callTimes: number[] = [];

function underRateLimit(): boolean {
  const cutoff = Date.now() - 3_600_000;
  while (callTimes.length > 0 && callTimes[0]! < cutoff) callTimes.shift();
  return callTimes.length < config.resolution.USDA_RATE_LIMIT_PER_HOUR;
}

function pick(nutrients: UsdaNutrient[], name: string): number {
  const hit = nutrients.find((n) => n.nutrientName === name);
  return typeof hit?.value === 'number' && Number.isFinite(hit.value) ? hit.value : 0;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * "Energy" appears more than once — kcal and kJ. Prefer the kcal row; fall back
 * to converting a kJ-only value so a food never resolves at ~4× its calories.
 */
function energyKcal(nutrients: UsdaNutrient[]): number {
  const energy = nutrients.filter((n) => n.nutrientName === 'Energy');
  const kcal = energy.find((n) => n.unitName?.toUpperCase() === 'KCAL');
  if (kcal && finite(kcal.value)) return kcal.value;
  const kj = energy.find((n) => n.unitName?.toUpperCase() === 'KJ');
  if (kj && finite(kj.value)) return kj.value / 4.184;
  const any = energy.find((n) => finite(n.value));
  return any && finite(any.value) ? any.value : 0;
}

/**
 * USDA FoodData Central search — first result only. Better for generic and raw
 * ingredients; no NOVA. See docs/08-nutrition-resolution.md.
 */
export async function lookupUsda(query: string): Promise<SourceResult | null> {
  const apiKey = process.env.USDA_FDC_API_KEY;
  if (!apiKey) return null;
  if (!underRateLimit()) throw new Error('USDA hourly rate limit reached');
  callTimes.push(Date.now());

  const url =
    `${config.resolution.USDA_BASE_URL}/v1/foods/search` +
    `?api_key=${apiKey}&pageSize=1&query=${encodeURIComponent(query)}`;

  const res = await fetch(url, {
    signal: AbortSignal.timeout(config.resolution.SOURCE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`USDA responded ${res.status}`);

  const body = (await res.json()) as { foods?: UsdaFood[] };
  const food = body.foods?.[0];
  const nutrients = food?.foodNutrients ?? [];
  const kcal = energyKcal(nutrients);
  if (!food || kcal === 0) return null;

  return {
    name: typeof food.description === 'string' && food.description ? food.description : query,
    externalId: food.fdcId != null ? String(food.fdcId) : null,
    kcalPer100g: kcal,
    proteinPer100g: pick(nutrients, 'Protein'),
    carbsPer100g: pick(nutrients, 'Carbohydrate, by difference'),
    fatPer100g: pick(nutrients, 'Total lipid (fat)'),
    novaGroup: null,
    foodGroup: null,
  };
}
