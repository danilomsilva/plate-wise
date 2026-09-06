import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

export const pool = new Pool({ connectionString });
export const db = drizzle(pool, { schema, casing: 'snake_case' });

/**
 * A read against a migrated table — proves the connection is live and that
 * migrations have been applied. Called once at startup; the server exits if it
 * throws.
 */
export async function assertDbReady(): Promise<void> {
  await db.select().from(schema.appMeta).limit(1);
}
