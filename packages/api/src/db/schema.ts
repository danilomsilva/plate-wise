import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Bootstrap metadata table. Its only job right now is to give B0 a migrated
 * table to read at startup; real domain tables land alongside it in B1.
 */
export const appMeta = pgTable('app_meta', {
  key: text().primaryKey(),
  value: text().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
