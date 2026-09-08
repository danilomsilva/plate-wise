import { date, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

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
 * An opaque server-side session. The cookie carries only `id`; every request
 * looks the row up and checks `expiresAt`. Deleted on logout (and, later, on
 * password reset and account deletion).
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
