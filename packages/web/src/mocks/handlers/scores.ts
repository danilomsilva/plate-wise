import { http, HttpResponse, type PathParams } from 'msw';
import type {
  ApiError,
  DailyScore,
  DayScoreResponse,
  Entry,
  NovaContribution,
  NovaGroup,
  ScoreBreakdown,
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

export const scoresHandlers = [
  http.get<PathParams, never, DayScoreResponse | ApiError>('/api/scores/day', ({ request }) => {
    const user = currentUser();
    if (!user) return unauthorized();
    const date =
      new URL(request.url).searchParams.get('date') ?? new Date().toISOString().slice(0, 10);
    const entries = db.entriesFor(user.profile.id, date);
    return HttpResponse.json<DayScoreResponse>(
      scoreDay(entries, user.profile.maintenance_kcal, date),
    );
  }),
];
