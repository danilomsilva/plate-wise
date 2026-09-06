import type { DailyScore, DayScoreResponse, MonthScores, WeekScores } from '@platewise/shared';
import { apiClient } from './api';

export const getDayScore = (date: string): Promise<DayScoreResponse> =>
  apiClient<DayScoreResponse>(`/scores/day?date=${date}`);

export const getWeekScores = (start: string): Promise<WeekScores> =>
  apiClient<WeekScores>(`/scores/week?start=${start}`);

export const getMonthScores = (month: string): Promise<MonthScores> =>
  apiClient<MonthScores>(`/scores/month?month=${month}`);

/** One plain-English line summarising a complete day's index. */
export function indexRead(s: DailyScore): string {
  if (!s.complete) return 'not enough logged yet to score today';
  const dev = s.maintenance_kcal_at_time
    ? (s.total_kcal - s.maintenance_kcal_at_time) / s.maintenance_kcal_at_time
    : 0;
  const cal =
    Math.abs(dev) < 0.1
      ? 'calories on track'
      : dev < 0
        ? 'calories running low'
        : 'calories running high';
  const quality =
    s.quality_component >= 40
      ? 'quality strong'
      : s.quality_component >= 28
        ? 'quality good'
        : 'quality mixed';
  return `${quality}, ${cal}`;
}

/** "300 kcal under a typical day" / "about a typical day". */
export function calorieRead(s: DailyScore): string {
  const diff = s.total_kcal - s.maintenance_kcal_at_time;
  const abs = Math.abs(diff);
  if (!s.maintenance_kcal_at_time || abs < 75) return 'about a typical day';
  return `${Math.round(abs / 25) * 25} kcal ${diff < 0 ? 'under' : 'over'} a typical day`;
}

export const LOW_CONFIDENCE = 0.6;
