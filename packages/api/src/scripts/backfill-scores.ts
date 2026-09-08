import { db, pool } from '../db/index.js';
import { entries } from '../db/schema.js';
import { SyncScoreRecomputer } from '../scoring/recompute.js';

/**
 * One-off: recompute `daily_scores` for every day every user has an entry on.
 * Idempotent — safe to run again. Needed once for entries logged before B6.
 */
async function main(): Promise<void> {
  const recomputer = new SyncScoreRecomputer();
  const users = await db.selectDistinct({ userId: entries.userId }).from(entries);
  for (const { userId } of users) {
    await recomputer.recomputeAll(userId);
    process.stdout.write(`backfilled scores for ${userId}\n`);
  }
  await pool.end();
}

main().catch((err) => {
  process.stderr.write(`${String(err)}\n`);
  process.exit(1);
});
