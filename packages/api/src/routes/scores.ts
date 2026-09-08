import { and, eq, gte, lte } from 'drizzle-orm';
import fp from 'fastify-plugin';
import type {
  Comparison,
  DailyScore,
  DayIndex,
  DayScoreResponse,
  MonthPoint,
  MonthScores,
  NovaContribution,
  NovaGroup,
  ScoreBreakdown,
  WeekScores,
} from '@platewise/shared';
import { config } from '../config/index.js';
import { db } from '../db/index.js';
import { dailyScores, entries, entryItems, users } from '../db/schema.js';
import { requireAuth } from '../plugins/session.js';
import { shiftDate } from '../scoring/compute.js';

const YMD = '^\\d{4}-\\d{2}-\\d{2}$';
const MONTH = '^\\d{4}-\\d{2}$';
const WINDOW = config.scoring.VARIETY_WINDOW_DAYS;

type ScoreRow = typeof dailyScores.$inferSelect;

const round = (n: number) => Math.round(n);
const mean = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / ns.length;

function toDailyScore(row: ScoreRow): DailyScore {
  return {
    date: row.date,
    index: row.index,
    calorie_component: row.calorieComponent,
    quality_component: row.qualityComponent,
    nova_subscore: row.novaSubscore,
    variety_subscore: row.varietySubscore,
    total_kcal: row.totalKcal,
    maintenance_kcal_at_time: row.maintenanceKcalAtTime,
    complete: row.complete,
    nova_confidence: row.novaConfidence,
  };
}

function emptyDay(date: string, maintenance: number): DailyScore {
  return {
    date,
    index: 0,
    calorie_component: 0,
    quality_component: 0,
    nova_subscore: 0,
    variety_subscore: null,
    total_kcal: 0,
    maintenance_kcal_at_time: maintenance,
    complete: false,
    nova_confidence: 1,
  };
}

const novaEffect = (g: NovaGroup): NovaContribution['effect'] =>
  g <= 2 ? 'up' : g === 3 ? 'neutral' : 'down';

async function maintenanceOf(userId: string): Promise<number> {
  const [u] = await db
    .select({ m: users.maintenanceKcal })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return u?.m ?? 0;
}

function rangeRows(userId: string, from: string, to: string): Promise<ScoreRow[]> {
  return db
    .select()
    .from(dailyScores)
    .where(
      and(eq(dailyScores.userId, userId), gte(dailyScores.date, from), lte(dailyScores.date, to)),
    );
}

export const scoresRoutes = fp(
  (app, _opts, done) => {
    app.get(
      '/scores/day',
      {
        preHandler: requireAuth,
        schema: {
          querystring: { type: 'object', properties: { date: { type: 'string', pattern: YMD } } },
        },
      },
      async (request): Promise<DayScoreResponse> => {
        const userId = request.user!.id;
        const { date: qs } = request.query as { date?: string };
        const date = qs ?? new Date().toISOString().slice(0, 10);

        const [row] = await db
          .select()
          .from(dailyScores)
          .where(and(eq(dailyScores.userId, userId), eq(dailyScores.date, date)))
          .limit(1);

        const score = row ? toDailyScore(row) : emptyDay(date, await maintenanceOf(userId));

        const itemRows = await db
          .select({ name: entryItems.name, kcal: entryItems.kcal, novaGroup: entryItems.novaGroup })
          .from(entries)
          .innerJoin(entryItems, eq(entryItems.entryId, entries.id))
          .where(and(eq(entries.userId, userId), eq(entries.date, date)));

        const nova_items: NovaContribution[] = itemRows
          .map((it) => ({
            name: it.name,
            kcal: it.kcal,
            nova_group: it.novaGroup as NovaGroup,
            effect: novaEffect(it.novaGroup as NovaGroup),
          }))
          .sort((a, b) => b.kcal - a.kcal);

        const variety: ScoreBreakdown['variety'] =
          row && row.varietySubscore !== null
            ? {
                distinct_foods: row.varietyDistinctFoods ?? 0,
                distinct_groups: row.varietyDistinctGroups ?? 0,
                window_days: WINDOW,
              }
            : null;

        return { score, breakdown: { nova_items, variety } };
      },
    );

    app.get(
      '/scores/week',
      {
        preHandler: requireAuth,
        schema: {
          querystring: { type: 'object', properties: { start: { type: 'string', pattern: YMD } } },
        },
      },
      async (request): Promise<WeekScores> => {
        const userId = request.user!.id;
        const { start: qs } = request.query as { start?: string };
        const start = qs ?? new Date().toISOString().slice(0, 10);
        const end = shiftDate(start, 6);

        const byDate = new Map(
          (await rangeRows(userId, shiftDate(start, -7), end)).map((r) => [r.date, r]),
        );

        const days: DayIndex[] = Array.from({ length: 7 }, (_v, i) => {
          const d = shiftDate(start, i);
          const r = byDate.get(d);
          return { date: d, index: r?.index ?? 0, complete: r?.complete ?? false };
        });

        const done = days.filter((d) => d.complete);
        const average = done.length ? round(mean(done.map((d) => d.index))) : null;
        const best = done.length ? done.reduce((a, b) => (b.index > a.index ? b : a)) : null;
        const worst = done.length ? done.reduce((a, b) => (b.index < a.index ? b : a)) : null;

        const prev = Array.from({ length: 7 }, (_v, i) =>
          byDate.get(shiftDate(start, i - 7)),
        ).filter((r): r is ScoreRow => Boolean(r?.complete));
        let comparison: Comparison | undefined;
        if (
          average !== null &&
          done.length >= config.scoring.COMPARISON_MIN_COMPLETE_WEEK &&
          prev.length >= config.scoring.COMPARISON_MIN_COMPLETE_WEEK
        ) {
          const previous_average = round(mean(prev.map((r) => r.index)));
          comparison = { previous_average, delta: average - previous_average };
        }

        return { start, days, average, best, worst, ...(comparison ? { comparison } : {}) };
      },
    );

    app.get(
      '/scores/month',
      {
        preHandler: requireAuth,
        schema: {
          querystring: {
            type: 'object',
            properties: { month: { type: 'string', pattern: MONTH } },
          },
        },
      },
      async (request): Promise<MonthScores> => {
        const userId = request.user!.id;
        const { month: qs } = request.query as { month?: string };
        const month = qs ?? new Date().toISOString().slice(0, 7);
        const [y, m] = month.split('-').map(Number);
        const daysInMonth = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
        const first = `${month}-01`;
        const last = `${month}-${String(daysInMonth).padStart(2, '0')}`;

        const prevMonthDate = shiftDate(first, -1);
        const prevMonth = prevMonthDate.slice(0, 7);

        const rows = await rangeRows(userId, `${prevMonth}-01`, last);
        const byDate = new Map(rows.map((r) => [r.date, r]));

        const days: MonthPoint[] = Array.from({ length: daysInMonth }, (_v, i) => {
          const d = `${month}-${String(i + 1).padStart(2, '0')}`;
          const r = byDate.get(d);
          return {
            date: d,
            index: r?.index ?? 0,
            complete: r?.complete ?? false,
            calorie_component: r?.calorieComponent ?? 0,
            quality_component: r?.qualityComponent ?? 0,
            upf_share: r?.upfShare ?? 0,
          };
        });

        const done = days.filter((d) => d.complete);
        const calorie_component_avg = done.length
          ? round(mean(done.map((d) => d.calorie_component)))
          : null;
        const quality_component_avg = done.length
          ? round(mean(done.map((d) => d.quality_component)))
          : null;
        const upf_share_avg = done.length
          ? Number(mean(done.map((d) => d.upf_share)).toFixed(2))
          : null;

        const prevDone = rows
          .filter((r) => r.date.startsWith(prevMonth) && r.complete)
          .map((r) => r.index);
        let comparison: Comparison | undefined;
        const need = config.scoring.COMPARISON_MIN_COMPLETE_MONTH;
        if (done.length >= need && prevDone.length >= need) {
          const previous_average = round(mean(prevDone));
          comparison = {
            previous_average,
            delta: round(mean(done.map((d) => d.index))) - previous_average,
          };
        }

        return {
          month,
          days,
          calorie_component_avg,
          quality_component_avg,
          upf_share_avg,
          ...(comparison ? { comparison } : {}),
        };
      },
    );

    done();
  },
  { name: 'scores-routes' },
);
