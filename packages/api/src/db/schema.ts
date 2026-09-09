import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Bootstrap metadata table. Its only job is to give startup a migrated table to
 * read (`assertDbReady`); it carries no domain data.
 */
export const appMeta = pgTable('app_meta', {
  key: text().primaryKey(),
  value: text().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/**
 * A person's account and profile in one row (see docs/04-data-model.md). Every
 * profile column is nullable: a fresh signup has only an email and a password
 * hash — the rest is filled in during onboarding. The `/me` route coalesces the
 * nulls to the non-null `Profile` shape the client expects.
 *
 * `maintenance_kcal` is derived (Mifflin–St Jeor) and rewritten whenever an
 * energy field changes; `email` is stored lowercased by the routes.
 */
export const users = pgTable(
  'users',
  {
    id: uuid().primaryKey().defaultRandom(),
    email: text().notNull(),
    passwordHash: text().notNull(),
    displayName: text(),
    dateOfBirth: date(),
    sexAtBirth: text(),
    heightCm: numeric({ mode: 'number' }),
    weightKg: numeric({ mode: 'number' }),
    activityLevel: text(),
    timezone: text(),
    maintenanceKcal: numeric({ mode: 'number' }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('users_email_key').on(t.email)],
);

/**
 * The shared nutrition cache (docs/04-data-model.md). Checked before any
 * external call; every external hit (OFF / USDA / LLM) is written back here so
 * the next occurrence resolves locally. Not owned by any user.
 */
export const foods = pgTable(
  'foods',
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    normalisedName: text().notNull(),
    source: text().notNull(), // 'off' | 'usda' | 'llm'
    externalId: text(), // OFF barcode / USDA fdcId; null for llm
    kcalPer100g: numeric('kcal_per_100g', { mode: 'number' }).notNull(),
    proteinPer100g: numeric('protein_per_100g', { mode: 'number' }).notNull(),
    carbsPer100g: numeric('carbs_per_100g', { mode: 'number' }).notNull(),
    fatPer100g: numeric('fat_per_100g', { mode: 'number' }).notNull(),
    novaGroup: integer(), // 1–4; null when the source has no value
    foodGroup: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('foods_normalised_name_key').on(t.normalisedName)],
);

/**
 * A single-use, short-lived password-reset token. Stored raw (DB-only, high
 * entropy, expires fast); deleting the user cascades these away.
 */
export const resetTokens = pgTable('reset_tokens', {
  id: uuid().primaryKey().defaultRandom(),
  userId: uuid()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  token: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  usedAt: timestamp({ withTimezone: true }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/**
 * An opaque server-side session. The cookie carries only `id`; every request
 * looks the row up and checks `expiresAt`. Deleted on logout, on password
 * reset (all of the user's), and on account deletion.
 */
export const sessions = pgTable('sessions', {
  id: uuid().primaryKey().defaultRandom(),
  userId: uuid()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

/**
 * One logged meal (docs/04-data-model.md). `date` is the local calendar date in
 * the user's timezone at write time. `copied_from_entry_id` is a provenance
 * note, never a live link — editing or deleting either side is independent.
 */
export const entries = pgTable(
  'entries',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    date: date().notNull(),
    slot: text().notNull(),
    loggedAt: timestamp({ withTimezone: true }).notNull(),
    rawText: text(), // text the user typed for any newly parsed items
    promptVersion: text(),
    source: text().notNull(), // 'typed' | 'repeat' | 'household'
    copiedFromEntryId: uuid(), // no FK — provenance only
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('entries_user_id_date_idx').on(t.userId, t.date)],
);

/** The resolved items of an entry. Macros are stored, not referenced. */
export const entryItems = pgTable(
  'entry_items',
  {
    id: uuid().primaryKey().defaultRandom(),
    entryId: uuid()
      .notNull()
      .references(() => entries.id, { onDelete: 'cascade' }),
    // 0-based order of the item within its entry, as the user confirmed it.
    position: integer().notNull().default(0),
    foodId: uuid().references(() => foods.id),
    name: text().notNull(),
    quantity: numeric({ mode: 'number' }).notNull(),
    unit: text().notNull(),
    kcal: numeric({ mode: 'number' }).notNull(),
    proteinG: numeric('protein_g', { mode: 'number' }).notNull(),
    carbsG: numeric('carbs_g', { mode: 'number' }).notNull(),
    fatG: numeric('fat_g', { mode: 'number' }).notNull(),
    novaGroup: integer().notNull(),
    novaSource: text().notNull(), // 'database' | 'llm'
    foodGroup: text().notNull(),
    confidence: numeric({ mode: 'number' }).notNull(),
    assumedQuantity: boolean().notNull(),
    estimated: boolean().notNull(),
  },
  (t) => [
    index('entry_items_entry_id_idx').on(t.entryId),
    index('entry_items_food_id_idx').on(t.foodId),
  ],
);

/**
 * Materialised score, one row per user per scored day. Keeps the components and
 * raw inputs — not just `index` — so any past score can be re-explained and
 * recomputed after weights are retuned (docs/05-scoring.md §6). Recompute
 * deletes the row for a day that ends up with no entries.
 */
export const dailyScores = pgTable(
  'daily_scores',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    date: date().notNull(),
    index: integer().notNull(),
    calorieComponent: numeric({ mode: 'number' }).notNull(),
    qualityComponent: numeric({ mode: 'number' }).notNull(),
    novaSubscore: numeric({ mode: 'number' }).notNull(),
    varietySubscore: numeric({ mode: 'number' }), // null before the 14-day window
    varietyDistinctFoods: integer(),
    varietyDistinctGroups: integer(),
    totalKcal: numeric({ mode: 'number' }).notNull(),
    maintenanceKcalAtTime: numeric({ mode: 'number' }).notNull(),
    novaConfidence: numeric({ mode: 'number' }).notNull(),
    upfShare: numeric({ mode: 'number' }).notNull(), // kcal share from NOVA 4
    complete: boolean().notNull(),
    computedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('daily_scores_user_id_date_key').on(t.userId, t.date)],
);

/** A group of people who live together (docs/04-data-model.md). The owner must
 *  also have a `household_members` row. */
export const households = pgTable('households', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  ownerUserId: uuid()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** One person is in one household at a time — `user_id` is unique. */
export const householdMembers = pgTable(
  'household_members',
  {
    id: uuid().primaryKey().defaultRandom(),
    householdId: uuid()
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('household_members_user_id_key').on(t.userId)],
);

/** An invite to an email. Actionable once that address has an account. */
export const householdInvites = pgTable(
  'household_invites',
  {
    id: uuid().primaryKey().defaultRandom(),
    householdId: uuid()
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    email: text().notNull(), // lowercased by the routes
    invitedBy: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text().notNull().default('pending'), // pending | accepted | declined | revoked
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    uniqueIndex('household_invites_pending_key')
      .on(t.householdId, t.email)
      .where(sql`${t.status} = 'pending'`),
  ],
);
