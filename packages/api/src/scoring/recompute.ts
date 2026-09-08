import { eq } from 'drizzle-orm';
import { config } from '../config/index.js';
import { db } from '../db/index.js';
import { entries } from '../db/schema.js';
import { computeDay, shiftDate } from './compute.js';

/**
 * Changing an entry invalidates that day's score and — because variety reads a
 * trailing 14-day window — the following 13. See docs/03-architecture.md.
 */
export interface ScoreRecomputer {
  /** Recompute `date` … `date + RECOMPUTE_FORWARD_DAYS - 1`. */
  recomputeFrom(userId: string, date: string): Promise<void>;
  /** Recompute every day the user has an entry on (e.g. after a maintenance change). */
  recomputeAll(userId: string): Promise<void>;
}

export class SyncScoreRecomputer implements ScoreRecomputer {
  async recomputeFrom(userId: string, date: string): Promise<void> {
    for (let i = 0; i < config.scoring.RECOMPUTE_FORWARD_DAYS; i += 1) {
      await computeDay(userId, shiftDate(date, i));
    }
  }

  async recomputeAll(userId: string): Promise<void> {
    const dates = await db
      .selectDistinct({ date: entries.date })
      .from(entries)
      .where(eq(entries.userId, userId));
    for (const { date } of dates) {
      await computeDay(userId, date);
    }
  }
}
