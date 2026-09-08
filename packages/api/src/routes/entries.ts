import fp from 'fastify-plugin';
import type { FoodGroup, ParseRequest, ParseResponse, ResolvedItem } from '@platewise/shared';
import type { ExtractedItem } from '../llm/types.js';
import { requireAuth } from '../plugins/session.js';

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

/**
 * Extraction output → the `ResolvedItem` contract shape. Nutrition numbers stay
 * zero here — nutrition resolution (B3) fills them in and this mapping is
 * replaced. Household units are also resolved to g/ml in B3.
 */
function toResolvedItem(item: ExtractedItem): ResolvedItem {
  const unit = item.unit === 'g' || item.unit === 'ml' ? item.unit : 'g';
  const foodGroup = FOOD_GROUPS.includes(item.food_group_hint as FoodGroup)
    ? (item.food_group_hint as FoodGroup)
    : 'other';
  return {
    name: item.name,
    quantity: item.quantity,
    unit,
    kcal: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    nova_group: item.nova_hint,
    nova_source: 'llm',
    food_group: foodGroup,
    assumed_quantity: item.quantity_source === 'assumed',
    estimated: true,
    confidence: item.confidence,
  };
}

const parseBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['slot', 'text'],
  properties: {
    slot: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
    text: { type: 'string', minLength: 1, maxLength: 2000 },
  },
} as const;

/** `POST /entries/parse` — extraction only. Never touches the database. */
export const entriesRoutes = fp(
  (app, _opts, done) => {
    app.post(
      '/entries/parse',
      { schema: { body: parseBodySchema }, preHandler: requireAuth },
      async (request): Promise<ParseResponse> => {
        const { slot, text } = request.body as ParseRequest;
        const items = await app.llm.extract(text, slot);
        return { items: items.map(toResolvedItem) };
      },
    );
    done();
  },
  { name: 'entries-routes' },
);
