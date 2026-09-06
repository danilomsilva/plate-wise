import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { DayScoreResponse } from '@platewise/shared';
import { ScreenLayout } from '../components/ScreenLayout';
import { ApiClientError } from '../lib/api';
import { toDateKey } from '../lib/entries';
import { formatDayLabel, formatKcal } from '../lib/format';
import { LOW_CONFIDENCE, calorieRead, getDayScore, indexRead } from '../lib/scores';

const effectWord = { up: 'raises', down: 'lowers', neutral: 'neutral' } as const;

export function Breakdown() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const date = params.get('date') ?? toDateKey(new Date());

  const [data, setData] = useState<DayScoreResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDayScore(date)
      .then(setData)
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : 'Could not load the breakdown.'),
      );
  }, [date]);

  const s = data?.score;
  const b = data?.breakdown;

  // Centre-anchored calorie mark: 50% = maintenance, clamped to the visible track.
  const calPct = s
    ? Math.max(
        6,
        Math.min(
          94,
          50 +
            (s.maintenance_kcal_at_time
              ? ((s.total_kcal - s.maintenance_kcal_at_time) / s.maintenance_kcal_at_time) * 45
              : 0),
        ),
      )
    : 50;

  return (
    <ScreenLayout onBack={() => navigate(-1)}>
      <h1 className="sr-only">Score breakdown</h1>
      <p className="text-[13px] text-ink-quiet">{formatDayLabel(date)}</p>

      {error && <p className="mt-4 text-[13px] text-danger">{error}</p>}

      {s && b && (
        <>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="font-mono text-[44px] font-semibold tracking-[-0.02em] text-ink">
              {s.complete ? s.index : '—'}
            </span>
            <span className="text-[15px] leading-[1.4] text-ink-quiet text-pretty">
              {indexRead(s)}
            </span>
          </div>

          {/* Calorie half */}
          <section className="mt-8 border-t border-hairline-soft pt-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[13px] uppercase tracking-[0.1em] text-ink-quiet">Calories</h2>
              <span className="font-mono text-[14px] text-ink-muted">
                {s.calorie_component} / 50
              </span>
            </div>
            <p className="mt-2 text-[15px] leading-[1.5] text-ink">{calorieRead(s)}</p>
            <div className="relative mt-4 h-2 rounded-full bg-hairline-soft">
              <div className="absolute top-[-4px] bottom-[-4px] left-1/2 w-px bg-ink-hint" />
              <div
                className="absolute top-[-4px] h-4 w-4 -translate-x-1/2 rounded-full bg-accent"
                style={{ left: `${calPct}%` }}
              />
            </div>
            <p className="mt-2 text-[12px] text-ink-muted">
              around {formatKcal(s.total_kcal)} kcal · a typical day is ~
              {formatKcal(s.maintenance_kcal_at_time)}
            </p>
          </section>

          {/* Quality half */}
          <section className="mt-7 border-t border-hairline-soft pt-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[13px] uppercase tracking-[0.1em] text-ink-quiet">Quality</h2>
              <span className="font-mono text-[14px] text-ink-muted">
                {s.quality_component} / 50
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-[15px] text-ink">Processing (NOVA)</span>
              <span className="font-mono text-[14px] text-ink-quiet">{s.nova_subscore} / 100</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-[15px] text-ink">Variety</span>
              <span className="text-[13px] text-ink-quiet">
                {b.variety
                  ? `${b.variety.distinct_foods} foods · ${b.variety.distinct_groups} groups`
                  : 'Not scored yet (first 14 days)'}
              </span>
            </div>

            {s.nova_confidence < LOW_CONFIDENCE && (
              <p className="mt-3 text-[12px] leading-[1.5] text-ink-muted">
                Some items were estimated, so the processing score is approximate.
              </p>
            )}
          </section>

          {/* NOVA detail */}
          {b.nova_items.length > 0 && (
            <section className="mt-7 border-t border-hairline-soft pt-5">
              <h2 className="text-[13px] uppercase tracking-[0.1em] text-ink-quiet">
                What moved the processing score
              </h2>
              <ul className="mt-3 divide-y divide-hairline-soft">
                {b.nova_items.map((it, i) => (
                  <li
                    key={`${it.name}-${i}`}
                    className="flex items-baseline justify-between gap-3 py-2.5"
                  >
                    <span className="min-w-0 truncate text-[15px] text-ink">{it.name}</span>
                    <span className="shrink-0 text-[13px] text-ink-quiet">
                      {effectWord[it.effect]} · <span className="font-mono">{it.kcal}</span> kcal
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </ScreenLayout>
  );
}
