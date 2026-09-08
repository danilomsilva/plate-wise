import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { foods } from '../db/schema.js';

export type FoodRow = typeof foods.$inferSelect;
export type NewFood = typeof foods.$inferInsert;

/** Cache lookup by the normalised-exact key. */
export async function findFoodByNormalised(normalised: string): Promise<FoodRow | null> {
  const [row] = await db.select().from(foods).where(eq(foods.normalisedName, normalised)).limit(1);
  return row ?? null;
}

/** Write-through. First writer for a normalised name wins; races are no-ops. */
export async function saveFood(row: NewFood): Promise<void> {
  await db.insert(foods).values(row).onConflictDoNothing({ target: foods.normalisedName });
}
