import { http, HttpResponse, type PathParams } from 'msw';
import type {
  ApiError,
  Comparison,
  DailyScore,
  DayIndex,
  DayScoreResponse,
  Entry,
  MonthPoint,
  MonthScores,
  NovaContribution,
  NovaGroup,
  ScoreBreakdown,
  WeekScores,
} from '@platewise/shared';
import { db } from '../db';
import { currentUser } from '../session';

const unauthorized = () =>
  HttpResponse.json<ApiError>(
    { error: { code: 'unauthenticated', message: 'Sign in to continue.' } },
    { status: 401 },
  );

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const NOVA_POINTS: Record<NovaGroup, number> = { 1: 100, 2: 70, 3: 35, 4: 0 };

// The mock account has under 14 days of history, so variety never scores yet.
export function scoreDay(entries: Entry[], maintenance: number, date: string): DayScoreResponse {
  const items = entries.flatMap((e) => e.items);
  const totalKcal = items.reduce((sum, it) => sum + it.kcal, 0);
  const slots = new Set(entries.map((e) => e.slot));
  const complete = slots.size >= 2 && maintenance > 0 && totalKcal >= maintenance * 0.5;

  const deviation = maintenance > 0 ? Math.abs(totalKcal - maintenance) / maintenance : 1;
  const calorieComponent = totalKcal === 0 ? 0 : clamp(Math.round(50 - deviation * 120), 0, 50);

  const novaSubscore =
    totalKcal === 0
      ? 0
      : Math.round(
          items.reduce((sum, it) => sum + NOVA_POINTS[it.nova_group] * it.kcal, 0) / totalKcal,
        );

  const varietySubscore: number | null = null; // first 14 days

  const qualityComponent =
    varietySubscore === null
      ? Math.round(novaSubscore / 2)
      : Math.round((novaSubscore + varietySubscore) / 4);

  const index = clamp(Math.round(calorieComponent + qualityComponent), 0, 100);
  const novaConfidence =
    items.length === 0 ? 0 : items.reduce((sum, it) => sum + it.confidence, 0) / items.length;

  const score: DailyScore = {
    date,
    index,
    calorie_component: calorieComponent,
    quality_component: qualityComponent,
    nova_subscore: novaSubscore,
    variety_subscore: varietySubscore,
    total_kcal: totalKcal,
    maintenance_kcal_at_time: maintenance,
    complete,
    nova_confidence: Number(novaConfidence.toFixed(2)),
  };

  const nova_items: NovaContribution[] = items
    .map((it) => ({
      name: it.name,
      kcal: it.kcal,
      nova_group: it.nova_group,
      effect: (it.nova_group <= 2
        ? 'up'
        : it.nova_group === 3
          ? 'neutral'
          : 'down') as NovaContribution['effect'],
    }))
    .sort((a, b) => b.kcal - a.kcal);

  const breakdown: ScoreBreakdown = { nova_items, variety: null };
  return { score, breakdown };
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const mean = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / ns.length;
const upfShare = (items: { kcal: number; nova_group: NovaGroup }[], total: number) =>
  total === 0 ? 0 : items.filter((i) => i.nova_group === 4).reduce((s, i) => s + i.kcal, 0) / total;

interface DayFacts {
  date: string;
  index: number;
  complete: boolean;
  calorie_component: number;
  quality_component: number;
  upf_share: number;
}

/** Live from entries when present, else the seeded historical row, else empty. */
function dayFacts(userId: string, date: string, maintenance: number): DayFacts {
  const entries = db.entriesFor(userId, date);
  if (entries.length > 0) {
    const { score } = scoreDay(entries, maintenance, date);
    const items = entries.flatMap((e) => e.items);
    return {
      date,
      index: score.index,
      complete: score.complete,
      calorie_component: score.calorie_component,
      quality_component: score.quality_component,
      upf_share: upfShare(items, score.total_kcal),
    };
  }
  const seeded = db.scoreFor(date);
  if (seeded) {
    return {
      date,
      index: seeded.index,
      complete: seeded.complete,
      calorie_component: seeded.calorie_component,
      quality_component: seeded.quality_component,
      upf_share: seeded.upf_share,
    };
  }
  return {
    date,
    index: 0,
    complete: false,
    calorie_component: 0,
    quality_component: 0,
    upf_share: 0,
  };
}

export const scoresHandlers = [
  http.get<PathParams, never, DayScoreResponse | ApiError>('/api/scores/day', ({ request }) => {
    const user = currentUser();
    if (!user) return unauthorized();
    const date = new URL(request.url).searchParams.get('date') ?? iso(new Date());
    const entries = db.entriesFor(user.profile.id, date);
    if (entries.length > 0) {
      return HttpResponse.json<DayScoreResponse>(
        scoreDay(entries, user.profile.maintenance_kcal, date),
      );
    }
    const seeded = db.scoreFor(date);
    if (seeded) {
      const score: DailyScore = {
        date: seeded.date,
        index: seeded.index,
        calorie_component: seeded.calorie_component,
        quality_component: seeded.quality_component,
        nova_subscore: seeded.nova_subscore,
        variety_subscore: seeded.variety_subscore,
        total_kcal: seeded.total_kcal,
        maintenance_kcal_at_time: seeded.maintenance_kcal_at_time,
        complete: seeded.complete,
        nova_confidence: seeded.nova_confidence,
      };
      return HttpResponse.json<DayScoreResponse>({
        score,
        breakdown: { nova_items: [], variety: null },
      });
    }
    return HttpResponse.json<DayScoreResponse>(scoreDay([], user.profile.maintenance_kcal, date));
  }),

  http.get<PathParams, never, WeekScores | ApiError>('/api/scores/week', ({ request }) => {
    const user = currentUser();
    if (!user) return unauthorized();
    const start = new URL(request.url).searchParams.get('start') ?? iso(new Date());
    const maint = user.profile.maintenance_kcal;

    const days: DayIndex[] = Array.from({ length: 7 }, (_v, i) => {
      const f = dayFacts(user.profile.id, shift(start, i), maint);
      return { date: f.date, index: f.index, complete: f.complete };
    });
    const done = days.filter((d) => d.complete);
    const average = done.length ? Math.round(mean(done.map((d) => d.index))) : null;
    const best = done.length ? done.reduce((a, b) => (b.index > a.index ? b : a)) : null;
    const worst = done.length ? done.reduce((a, b) => (b.index < a.index ? b : a)) : null;

    const prev = Array.from({ length: 7 }, (_v, i) =>
      dayFacts(user.profile.id, shift(start, i - 7), maint),
    ).filter((d) => d.complete);
    let comparison: Comparison | undefined;
    if (average !== null && done.length >= 5 && prev.length >= 5) {
      const prevAvg = Math.round(mean(prev.map((d) => d.index)));
      comparison = { previous_average: prevAvg, delta: average - prevAvg };
    }

    return HttpResponse.json<WeekScores>({
      start,
      days,
      average,
      best,
      worst,
      ...(comparison ? { comparison } : {}),
    });
  }),

  http.get<PathParams, never, MonthScores | ApiError>('/api/scores/month', ({ request }) => {
    const user = currentUser();
    if (!user) return unauthorized();
    const month = new URL(request.url).searchParams.get('month') ?? iso(new Date()).slice(0, 7);
    const parts = month.split('-');
    const year = Number(parts[0]);
    const mon = Number(parts[1]);
    const maint = user.profile.maintenance_kcal;
    const count = new Date(year, mon, 0).getDate();

    const days: MonthPoint[] = [];
    for (let d = 1; d <= count; d += 1) {
      const key = `${month}-${String(d).padStart(2, '0')}`;
      const f = dayFacts(user.profile.id, key, maint);
      days.push({
        date: key,
        index: f.index,
        complete: f.complete,
        calorie_component: f.calorie_component,
        quality_component: f.quality_component,
        upf_share: Number(f.upf_share.toFixed(2)),
      });
    }
    const done = days.filter((p) => p.complete);
    const avg = (pick: (p: MonthPoint) => number) => (done.length ? mean(done.map(pick)) : null);
    const calAvg = done.length ? Math.round(mean(done.map((p) => p.calorie_component))) : null;
    const qualAvg = done.length ? Math.round(mean(done.map((p) => p.quality_component))) : null;
    const upfAvg = avg((p) => p.upf_share);

    const prevMonthKey =
      mon === 1 ? `${year - 1}-12` : `${year}-${String(mon - 1).padStart(2, '0')}`;
    const prevCount = new Date(
      Number(prevMonthKey.split('-')[0]),
      Number(prevMonthKey.split('-')[1]),
      0,
    ).getDate();
    const prevDone: number[] = [];
    for (let d = 1; d <= prevCount; d += 1) {
      const f = dayFacts(user.profile.id, `${prevMonthKey}-${String(d).padStart(2, '0')}`, maint);
      if (f.complete) prevDone.push(f.index);
    }
    let comparison: Comparison | undefined;
    if (done.length >= 18 && prevDone.length >= 18) {
      const current = Math.round(mean(done.map((p) => p.index)));
      const previous = Math.round(mean(prevDone));
      comparison = { previous_average: previous, delta: current - previous };
    }

    return HttpResponse.json<MonthScores>({
      month,
      days,
      calorie_component_avg: calAvg,
      quality_component_avg: qualAvg,
      upf_share_avg: upfAvg === null ? null : Number(upfAvg.toFixed(2)),
      ...(comparison ? { comparison } : {}),
    });
  }),
];
