import type { FoodGroup } from '@platewise/shared';
import type { MacroEstimate } from '../llm/types.js';

export type { MacroEstimate };

/** One hit from an external nutrition source, before scaling. */
export interface SourceResult extends MacroEstimate {
  /** The source's own name for the food; falls back to the query. */
  name: string;
  externalId: string | null;
  novaGroup: number | null;
  foodGroup: FoodGroup | null;
}

/** OFF / USDA lookups. Returns `null` on a miss; throws on error / timeout. */
export type NutritionSource = (query: string) => Promise<SourceResult | null>;
