import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

// `allowExitOnIdle` lets the test process exit once queries settle without an
// explicit `pool.end()` per test file; the server holds the loop open via
// `listen`, so it is a no-op there and `server.ts` still ends the pool onClose.
export const pool = new Pool({ connectionString, allowExitOnIdle: true });
export const db = drizzle(pool, { schema, casing: 'snake_case' });

/**
 * A read against a migrated table — proves the connection is live and that
 * migrations have been applied. Called once at startup; the server exits if it
 * throws.
 */
export async function assertDbReady(): Promise<void> {
  await db.select().from(schema.appMeta).limit(1);
}
