import { and, desc, eq, gte } from 'drizzle-orm';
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
import { entries, entryItems } from '../db/schema.js';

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

const itemValues = (entryId: string, items: ResolvedItem[]) =>
  items.map((it) => ({
    entryId,
    foodId: null,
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
export function createEntry(input: CreateEntryInput): Promise<Entry> {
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
      ? await tx.insert(entryItems).values(itemValues(row!.id, input.items)).returning()
      : [];
    return toEntry(row!, items);
  });
}

/** The caller's entries for one date, each with its items and ordered by time. */
export async function getDay(userId: string, date: string): Promise<Entry[]> {
  const rows = await db
    .select()
    .from(entries)
    .where(and(eq(entries.userId, userId), eq(entries.date, date)))
    .orderBy(entries.loggedAt);

  const out: Entry[] = [];
  for (const row of rows) {
    const items = await db.select().from(entryItems).where(eq(entryItems.entryId, row.id));
    out.push(toEntry(row, items));
  }
  return out;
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
        await tx.insert(entryItems).values(itemValues(id, patch.items));
      }
    }
    const items = await tx.select().from(entryItems).where(eq(entryItems.entryId, id));
    return toEntry(row!, items);
  });
}

export async function deleteEntry(id: string): Promise<void> {
  await db.delete(entries).where(eq(entries.id, id));
}

/** The caller's entries for a slot since `sinceDate` (inclusive), newest first. */
export function recentForSlot(userId: string, slot: Slot, sinceDate: string): Promise<Entry[]> {
  return db
    .select()
    .from(entries)
    .where(and(eq(entries.userId, userId), eq(entries.slot, slot), gte(entries.date, sinceDate)))
    .orderBy(desc(entries.loggedAt))
    .then(async (rows) => {
      const out: Entry[] = [];
      for (const row of rows) {
        const items = await db.select().from(entryItems).where(eq(entryItems.entryId, row.id));
        out.push(toEntry(row, items));
      }
      return out;
    });
}
