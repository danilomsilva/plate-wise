import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from '../db/index.js';

// Guard: these helpers TRUNCATE. Never let them touch a non-test database.
if (process.env.APP_ENV !== 'test' && !/test/.test(process.env.DATABASE_URL ?? '')) {
  throw new Error(
    'integration tests need APP_ENV="test" or a DATABASE_URL pointing at a *test* database',
  );
}

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));
let migrated = false;

/** Apply migrations once per process. Call from `beforeAll`. */
export async function setupTestDb(): Promise<void> {
  if (migrated) return;
  await migrate(db, { migrationsFolder });
  migrated = true;
}

/** Empty every domain table. Call from `beforeEach`. `sessions` goes via cascade. */
export async function resetTestDb(): Promise<void> {
  await db.execute(sql`truncate table users restart identity cascade`);
}

/** Close the shared pool. Call from `afterAll`. */
export async function closeTestDb(): Promise<void> {
  await pool.end();
}
