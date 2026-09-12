import { and, eq, gte, lte, min } from 'drizzle-orm';
import { config } from '../config/index.js';
import { db } from '../db/index.js';
import { dailyScores, entries, entryItems, users } from '../db/schema.js';
import { normaliseName } from '../nutrition/normalise.js';
import { scoreDay, type ScoreItem } from './score.js';

const WINDOW = config.scoring.VARIETY_WINDOW_DAYS;

export function shiftDate(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const daysBetween = (a: string, b: string): number =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * Recompute the score for one user-day from the database and upsert its row. A
 * day that ends up with no scorable items has its row deleted. See
 * docs/05-scoring.md.
 */
export async function computeDay(userId: string, date: string): Promise<void> {
  const dayRows = await db
    .select({
      slot: entries.slot,
      kcal: entryItems.kcal,
      novaGroup: entryItems.novaGroup,
      novaSource: entryItems.novaSource,
    })
    .from(entries)
    .innerJoin(entryItems, eq(entryItems.entryId, entries.id))
    .where(and(eq(entries.userId, userId), eq(entries.date, date)));

  if (dayRows.length === 0) {
    await db
      .delete(dailyScores)
      .where(and(eq(dailyScores.userId, userId), eq(dailyScores.date, date)));
    return;
  }

  const items: ScoreItem[] = dayRows.map((r) => ({
    kcal: r.kcal,
    novaGroup: r.novaGroup as ScoreItem['novaGroup'],
    novaSource: r.novaSource as ScoreItem['novaSource'],
  }));
  const totalKcal = items.reduce((s, it) => s + it.kcal, 0);

  const [u] = await db
    .select({ maintenance: users.maintenanceKcal })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const maintenance = u?.maintenance ?? 0;

  // Variety window: the scored day and the 13 before it.
  const windowStart = shiftDate(date, -(WINDOW - 1));
  const windowRows = await db
    .select({
      foodId: entryItems.foodId,
      name: entryItems.name,
      foodGroup: entryItems.foodGroup,
    })
    .from(entries)
    .innerJoin(entryItems, eq(entryItems.entryId, entries.id))
    .where(
      and(eq(entries.userId, userId), gte(entries.date, windowStart), lte(entries.date, date)),
    );
  // Identity is the resolved food when known, else the same normalised name the
  // cache is keyed by — so two spellings of one food count once.
  const distinctFoods = new Set(windowRows.map((r) => r.foodId ?? normaliseName(r.name))).size;
  const groupsCovered = new Set(windowRows.map((r) => r.foodGroup)).size;

  const [f] = await db
    .select({ first: min(entries.date) })
    .from(entries)
    .where(eq(entries.userId, userId));
  const hasFullWindow = daysBetween(f?.first ?? date, date) >= WINDOW;

  const score = scoreDay({
    totalKcal,
    maintenanceKcal: maintenance,
    items,
    slotsWithEntries: dayRows.map((r) => r.slot),
    variety: { hasFullWindow, distinctFoods, groupsCovered },
  });

  const upfKcal = items.reduce((s, it) => s + (it.novaGroup === 4 ? it.kcal : 0), 0);
  const upfShare = totalKcal > 0 ? upfKcal / totalKcal : 0;

  const row = {
    userId,
    date,
    index: score.index,
    calorieComponent: score.calorie_component,
    qualityComponent: score.quality_component,
    novaSubscore: score.nova_subscore,
    varietySubscore: score.variety_subscore,
    varietyDistinctFoods: hasFullWindow ? distinctFoods : null,
    varietyDistinctGroups: hasFullWindow ? groupsCovered : null,
    totalKcal: score.total_kcal,
    maintenanceKcalAtTime: score.maintenance_kcal_at_time,
    novaConfidence: score.nova_confidence,
    upfShare,
    complete: score.complete,
    computedAt: new Date(),
  };

  await db
    .insert(dailyScores)
    .values(row)
    .onConflictDoUpdate({ target: [dailyScores.userId, dailyScores.date], set: row });
}
