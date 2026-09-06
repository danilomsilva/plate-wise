import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MonthScores, WeekScores } from '@platewise/shared';
import { ApiClientError } from '../lib/api';
import { SkeletonRows } from '../components/Skeleton';
import { getMonthScores, getWeekScores } from '../lib/scores';

type View = 'week' | 'month';

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shiftDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const shiftMonth = (key: string, n: number) => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y ?? 2000, (m ?? 1) - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const weekdayLetter = (dateKey: string) =>
  new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-IE', { weekday: 'short' }).charAt(0);
const monthTitle = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y ?? 2000, (m ?? 1) - 1, 1).toLocaleDateString('en-IE', {
    month: 'long',
    year: 'numeric',
  });
};
const rangeTitle = (start: string) => {
  const a = new Date(`${start}T00:00:00`);
  const b = new Date(a.getTime() + 6 * 86_400_000);
  const fmt = (d: Date, withMonth: boolean) =>
    d.toLocaleDateString(
      'en-IE',
      withMonth ? { day: 'numeric', month: 'short' } : { day: 'numeric' },
    );
  return `${fmt(a, a.getMonth() !== b.getMonth())} – ${fmt(b, true)}`;
};

function Bar({ value, max, faint }: { value: number; max: number; faint?: boolean }) {
  const pct = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0;
  return (
    <div className="flex h-24 items-end">
      <div
        className={`w-full rounded-t-sm ${faint ? 'bg-hairline' : 'bg-accent'}`}
        style={{ height: `${pct}%` }}
      />
    </div>
  );
}

function deltaLine(delta: number, unit: string) {
  if (delta === 0) return `Level with ${unit}.`;
  return `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(delta)} ${delta > 0 ? 'on' : 'from'} ${unit}.`;
}

function WeekPanel({ data }: { data: WeekScores }) {
  return (
    <>
      <div className="mt-6 flex gap-1.5">
        {data.days.map((d) => (
          <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
            <span className="font-mono text-[11px] text-ink-muted">
              {d.complete ? d.index : '–'}
            </span>
            <Bar value={d.complete ? d.index : 0} max={100} faint={!d.complete} />
            <span className="text-[11px] text-ink-muted">{weekdayLetter(d.date)}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 border-t border-hairline-soft pt-4">
        {data.average === null ? (
          <p className="text-[15px] text-ink-quiet">
            Not enough complete days this week to average.
          </p>
        ) : (
          <p className="text-[15px] text-ink">
            Average <span className="font-mono font-semibold">{data.average}</span> over{' '}
            {data.days.filter((d) => d.complete).length} complete{' '}
            {data.days.filter((d) => d.complete).length === 1 ? 'day' : 'days'}.
          </p>
        )}
        {data.best && data.worst && (
          <p className="mt-2 text-[13px] text-ink-quiet">
            Best <span className="font-mono">{data.best.index}</span> ·{' '}
            {new Date(`${data.best.date}T00:00:00`).toLocaleDateString('en-IE', {
              weekday: 'long',
            })}
            {'  ·  '}Worst <span className="font-mono">{data.worst.index}</span> ·{' '}
            {new Date(`${data.worst.date}T00:00:00`).toLocaleDateString('en-IE', {
              weekday: 'long',
            })}
          </p>
        )}
        {data.comparison && (
          <p className="mt-2 text-[13px] text-ink-quiet">
            {deltaLine(data.comparison.delta, 'the week before')}
          </p>
        )}
        <p className="mt-3 text-[12px] text-ink-muted">
          Incomplete days are shown faint and left out of the average.
        </p>
      </div>
    </>
  );
}

function MonthPanel({ data }: { data: MonthScores }) {
  const upfPct = data.upf_share_avg === null ? null : Math.round(data.upf_share_avg * 100);
  return (
    <>
      <div className="mt-6 flex items-end gap-[3px]">
        {data.days.map((p) => {
          const pct = Math.max(4, Math.round(((p.complete ? p.index : 0) / 100) * 100));
          return (
            <div
              key={p.date}
              className={`flex-1 rounded-t-[2px] ${p.complete ? 'bg-accent' : 'bg-hairline'}`}
              style={{ height: `${pct * 0.9 + 6}px` }}
              title={`${p.date}: ${p.complete ? p.index : 'incomplete'}`}
            />
          );
        })}
      </div>
      <p className="mt-2 text-[12px] text-ink-muted">Daily index across the month.</p>

      <div className="mt-6 border-t border-hairline-soft pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] text-ink">Calories</span>
          <span className="font-mono text-[14px] text-ink-quiet">
            {data.calorie_component_avg === null ? '–' : `${data.calorie_component_avg} / 50`}
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <span className="text-[15px] text-ink">Quality</span>
          <span className="font-mono text-[14px] text-ink-quiet">
            {data.quality_component_avg === null ? '–' : `${data.quality_component_avg} / 50`}
          </span>
        </div>
        <p className="mt-3 text-[13px] text-ink-quiet">
          {upfPct === null
            ? 'Not enough complete days to summarise processing.'
            : `Ultra-processed food was about ${upfPct}% of calories this month.`}
        </p>
        {data.comparison && (
          <p className="mt-2 text-[13px] text-ink-quiet">
            {deltaLine(data.comparison.delta, 'the month before')}
          </p>
        )}
      </div>

      <div className="mt-6">
        <p className="text-[12px] uppercase tracking-[0.1em] text-ink-muted">
          Ultra-processed share
        </p>
        <div className="mt-2 flex items-end gap-[3px]">
          {data.days.map((p) => (
            <div
              key={p.date}
              className="flex-1 rounded-t-[2px] bg-ink-hint"
              style={{ height: `${Math.max(2, Math.round(p.upf_share * 60))}px` }}
              title={`${p.date}: ${Math.round(p.upf_share * 100)}%`}
            />
          ))}
        </div>
      </div>
    </>
  );
}

export function Trends() {
  const [params, setParams] = useSearchParams();
  const view = (params.get('view') as View | null) ?? 'week';
  const anchor =
    params.get('anchor') ??
    (view === 'week' ? shiftDays(iso(new Date()), -6) : iso(new Date()).slice(0, 7));

  const [week, setWeek] = useState<WeekScores | null>(null);
  const [month, setMonth] = useState<MonthScores | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    const run = view === 'week' ? getWeekScores(anchor) : getMonthScores(anchor);
    run
      .then((res) => {
        if (view === 'week') setWeek(res as WeekScores);
        else setMonth(res as MonthScores);
      })
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : 'Could not load trends.'),
      );
  }, [view, anchor]);

  const setView = (next: View) =>
    setParams({
      view: next,
      anchor: next === 'week' ? shiftDays(iso(new Date()), -6) : iso(new Date()).slice(0, 7),
    });
  const step = (dir: number) =>
    setParams({
      view,
      anchor: view === 'week' ? shiftDays(anchor, dir * 7) : shiftMonth(anchor, dir),
    });

  const title = useMemo(
    () => (view === 'week' ? rangeTitle(anchor) : monthTitle(anchor)),
    [view, anchor],
  );

  return (
    <div className="pb-6">
      <div className="flex gap-1 rounded-field bg-raised p-1">
        {(['week', 'month'] as View[]).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`flex-1 rounded-[10px] py-1.5 text-[14px] capitalize ${
              view === v ? 'bg-page font-semibold text-ink' : 'text-ink-quiet'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Previous"
          className="p-1 text-icon"
        >
          <ChevronLeft size={22} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <span className="text-[16px] font-semibold text-ink">{title}</span>
        <button type="button" onClick={() => step(1)} aria-label="Next" className="p-1 text-icon">
          <ChevronRight size={22} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>

      {error && <p className="mt-4 text-[13px] text-danger">{error}</p>}

      {!error && ((view === 'week' && !week) || (view === 'month' && !month)) && (
        <SkeletonRows rows={6} />
      )}

      {view === 'week' && week && <WeekPanel data={week} />}
      {view === 'month' && month && <MonthPanel data={month} />}
    </div>
  );
}
