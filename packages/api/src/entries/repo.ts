import { and, desc, eq, gte, inArray } from 'drizzle-orm';
import type {
  Entry,
  EntryItem,
  EntrySource,
  FoodGroup,
  NovaGroup,
  ResolvedItem,
  Slot,
} from '@platewise/shared';
import { db } from '../db/index.js';
import { entries, entryItems, foods } from '../db/schema.js';
import { normaliseName } from '../nutrition/normalise.js';

type EntryRow = typeof entries.$inferSelect;
type ItemRow = typeof entryItems.$inferSelect;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toEntryItem(row: ItemRow): EntryItem {
  return {
    id: row.id,
    ...(row.foodId ? { food_id: row.foodId } : {}),
    name: row.name,
    quantity: row.quantity,
    unit: row.unit as 'g' | 'ml',
    kcal: row.kcal,
    protein_g: row.proteinG,
    carbs_g: row.carbsG,
    fat_g: row.fatG,
    nova_group: row.novaGroup as NovaGroup,
    nova_source: row.novaSource as 'database' | 'llm',
    food_group: row.foodGroup as FoodGroup,
    assumed_quantity: row.assumedQuantity,
    estimated: row.estimated,
    confidence: row.confidence,
  };
}

function toEntry(row: EntryRow, items: ItemRow[]): Entry {
  return {
    id: row.id,
    user_id: row.userId,
    date: row.date,
    slot: row.slot as Slot,
    logged_at: row.loggedAt.toISOString(),
    source: row.source as EntrySource,
    ...(row.copiedFromEntryId ? { copied_from_entry_id: row.copiedFromEntryId } : {}),
    items: items.map(toEntryItem),
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

const byPosition = (a: { position: number }, b: { position: number }): number =>
  a.position - b.position;

/**
 * Map the normalised name of each item to a cached `foods.id`, when the cache
 * already holds it (populated by the resolution ladder at parse time). Items the
 * user renamed or added by hand simply miss and keep `food_id` null.
 */
async function foodIdsByName(items: ResolvedItem[]): Promise<Map<string, string>> {
  const names = [...new Set(items.map((it) => normaliseName(it.name)))];
  if (names.length === 0) return new Map();
  const rows = await db
    .select({ id: foods.id, normalisedName: foods.normalisedName })
    .from(foods)
    .where(inArray(foods.normalisedName, names));
  return new Map(rows.map((r) => [r.normalisedName, r.id]));
}

const itemValues = (
  entryId: string,
  items: ResolvedItem[],
  foodIdByName: Map<string, string>,
) =>
  items.map((it, position) => ({
    entryId,
    position,
    foodId: foodIdByName.get(normaliseName(it.name)) ?? null,
    name: it.name,
    quantity: it.quantity,
    unit: it.unit,
    kcal: it.kcal,
    proteinG: it.protein_g,
    carbsG: it.carbs_g,
    fatG: it.fat_g,
    novaGroup: it.nova_group,
    novaSource: it.nova_source,
    foodGroup: it.food_group,
    confidence: it.confidence,
    assumedQuantity: it.assumed_quantity,
    estimated: it.estimated,
  }));

export interface CreateEntryInput {
  userId: string;
  date: string;
  slot: Slot;
  loggedAt: Date;
  source: EntrySource;
  copiedFromEntryId?: string;
  rawText?: string;
  promptVersion?: string;
  items: ResolvedItem[];
}

/** Insert an entry and its items in one transaction. */
export async function createEntry(input: CreateEntryInput): Promise<Entry> {
  const foodIdByName = await foodIdsByName(input.items);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(entries)
      .values({
        userId: input.userId,
        date: input.date,
        slot: input.slot,
        loggedAt: input.loggedAt,
        source: input.source,
        copiedFromEntryId: input.copiedFromEntryId ?? null,
        rawText: input.rawText ?? null,
        promptVersion: input.promptVersion ?? null,
      })
      .returning();
    const items = input.items.length
      ? await tx
          .insert(entryItems)
          .values(itemValues(row!.id, input.items, foodIdByName))
          .returning()
      : [];
    return toEntry(row!, items.sort(byPosition));
  });
}

/** Attach items to entry rows with one batched query, preserving row order. */
async function hydrate(rows: EntryRow[]): Promise<Entry[]> {
  if (rows.length === 0) return [];
  const items = await db
    .select()
    .from(entryItems)
    .where(
      inArray(
        entryItems.entryId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(entryItems.position);
  const byEntry = new Map<string, ItemRow[]>();
  for (const it of items) {
    const list = byEntry.get(it.entryId);
    if (list) list.push(it);
    else byEntry.set(it.entryId, [it]);
  }
  return rows.map((row) => toEntry(row, byEntry.get(row.id) ?? []));
}

/** The caller's entries for one date, each with its items and ordered by time. */
export async function getDay(userId: string, date: string): Promise<Entry[]> {
  const rows = await db
    .select()
    .from(entries)
    .where(and(eq(entries.userId, userId), eq(entries.date, date)))
    .orderBy(entries.loggedAt);
  return hydrate(rows);
}

/** Return the row only if it exists and belongs to `userId`. */
export async function findOwned(userId: string, id: string): Promise<EntryRow | null> {
  if (!UUID_RE.test(id)) return null;
  const [row] = await db.select().from(entries).where(eq(entries.id, id)).limit(1);
  return row && row.userId === userId ? row : null;
}

export interface UpdateEntryPatch {
  slot?: Slot;
  date?: string;
  loggedAt?: Date;
  items?: ResolvedItem[];
}

/** Apply a patch; when `items` is given the old items are replaced wholesale. */
export function updateEntry(id: string, patch: UpdateEntryPatch): Promise<Entry> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(entries)
      .set({
        ...(patch.slot ? { slot: patch.slot } : {}),
        ...(patch.date ? { date: patch.date } : {}),
        ...(patch.loggedAt ? { loggedAt: patch.loggedAt } : {}),
        updatedAt: new Date(),
      })
      .where(eq(entries.id, id))
      .returning();

    if (patch.items) {
      await tx.delete(entryItems).where(eq(entryItems.entryId, id));
      if (patch.items.length > 0) {
        const foodIdByName = await foodIdsByName(patch.items);
        await tx.insert(entryItems).values(itemValues(id, patch.items, foodIdByName));
      }
    }
    const items = await tx
      .select()
      .from(entryItems)
      .where(eq(entryItems.entryId, id))
      .orderBy(entryItems.position);
    return toEntry(row!, items);
  });
}

export async function deleteEntry(id: string): Promise<void> {
  await db.delete(entries).where(eq(entries.id, id));
}

/** The caller's entries for a slot since `sinceDate` (inclusive), newest first. */
export async function recentForSlot(
  userId: string,
  slot: Slot,
  sinceDate: string,
): Promise<Entry[]> {
  const rows = await db
    .select()
    .from(entries)
    .where(and(eq(entries.userId, userId), eq(entries.slot, slot), gte(entries.date, sinceDate)))
    .orderBy(desc(entries.loggedAt));
  return hydrate(rows);
}
