import type { FoodGroup, NovaGroup, ResolvedItem } from '@platewise/shared';
import type { ExtractedItem } from '../llm/types.js';
import type { FoodRow, NewFood } from './foods-repo.js';
import { normaliseName } from './normalise.js';
import type { MacroEstimate, NutritionSource } from './types.js';
import { toCanonical } from './units.js';

const FOOD_GROUPS: FoodGroup[] = [
  'vegetables',
  'fruit',
  'grains',
  'legumes',
  'dairy',
  'meat',
  'fish',
  'nuts_seeds',
  'fats',
  'other',
];

function coerceGroup(hint: string | null | undefined): FoodGroup {
  return FOOD_GROUPS.includes(hint as FoodGroup) ? (hint as FoodGroup) : 'other';
}

function clampNova(n: number): NovaGroup {
  const r = Math.round(n);
  return (r < 1 ? 1 : r > 4 ? 4 : r) as NovaGroup;
}

export interface ResolveDeps {
  findFood: (normalised: string) => Promise<FoodRow | null>;
  saveFood: (row: NewFood) => Promise<void>;
  off: NutritionSource;
  usda: NutritionSource;
  estimateMacros: (name: string) => Promise<MacroEstimate>;
}

interface Macros {
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  novaGroup: number | null;
  foodGroup: FoodGroup | null;
}

const ZERO: Macros = {
  kcalPer100g: 0,
  proteinPer100g: 0,
  carbsPer100g: 0,
  fatPer100g: 0,
  novaGroup: null,
  foodGroup: null,
};

/**
 * The resolution ladder for one extracted item: cache → Open Food Facts → USDA →
 * LLM estimate, stopping at the first hit, writing every external hit back to
 * the cache. Any source error / timeout / limit falls through to the next; if
 * every rung fails the item comes back with zero macros and `estimated = true`.
 * See docs/08-nutrition-resolution.md.
 */
export async function resolveItem(item: ExtractedItem, deps: ResolveDeps): Promise<ResolvedItem> {
  const canonical = toCanonical(item.quantity, item.unit);
  const normalised = normaliseName(item.name);
  const hintGroup = coerceGroup(item.food_group_hint);

  let macros: Macros | null = null;
  let fromLlm = false;

  const cached = await deps.findFood(normalised);
  if (cached) {
    macros = {
      kcalPer100g: cached.kcalPer100g,
      proteinPer100g: cached.proteinPer100g,
      carbsPer100g: cached.carbsPer100g,
      fatPer100g: cached.fatPer100g,
      novaGroup: cached.novaGroup,
      foodGroup: coerceGroup(cached.foodGroup),
    };
    fromLlm = cached.source === 'llm';
  }

  if (!macros) {
    for (const source of ['off', 'usda'] as const) {
      try {
        const hit = await deps[source](item.name);
        if (!hit) continue;
        macros = { ...hit, foodGroup: hit.foodGroup ?? hintGroup };
        await deps.saveFood({
          name: hit.name,
          normalisedName: normalised,
          source,
          externalId: hit.externalId,
          kcalPer100g: hit.kcalPer100g,
          proteinPer100g: hit.proteinPer100g,
          carbsPer100g: hit.carbsPer100g,
          fatPer100g: hit.fatPer100g,
          novaGroup: hit.novaGroup,
          foodGroup: hit.foodGroup ?? hintGroup,
        });
        break;
      } catch {
        // rate-limited / errored / timed out — try the next source
      }
    }
  }

  if (!macros) {
    try {
      const est = await deps.estimateMacros(item.name);
      macros = { ...est, novaGroup: null, foodGroup: null };
      fromLlm = true;
      await deps.saveFood({
        name: item.name,
        normalisedName: normalised,
        source: 'llm',
        externalId: null,
        kcalPer100g: est.kcalPer100g,
        proteinPer100g: est.proteinPer100g,
        carbsPer100g: est.carbsPer100g,
        fatPer100g: est.fatPer100g,
        novaGroup: null,
        foodGroup: hintGroup,
      });
    } catch {
      // every rung failed
    }
  }

  const resolved = macros ?? ZERO;
  const factor = canonical.quantity / 100;
  const hasDbNova = resolved.novaGroup != null && !fromLlm;

  return {
    name: item.name,
    quantity: canonical.quantity,
    unit: canonical.unit,
    kcal: resolved.kcalPer100g * factor,
    protein_g: resolved.proteinPer100g * factor,
    carbs_g: resolved.carbsPer100g * factor,
    fat_g: resolved.fatPer100g * factor,
    nova_group: clampNova(resolved.novaGroup ?? item.nova_hint),
    nova_source: hasDbNova ? 'database' : 'llm',
    food_group: resolved.foodGroup ?? hintGroup,
    assumed_quantity: item.quantity_source === 'assumed',
    estimated: fromLlm || macros === null,
    confidence: item.confidence,
  };
}
