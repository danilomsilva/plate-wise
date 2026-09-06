import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DailyScore, DayEntries, Entry, Slot } from '@platewise/shared';
import {
  SLOTS,
  deleteEntry,
  entryLabel,
  getDayEntries,
  shiftDateKey,
  toDateKey,
} from '../lib/entries';
import { getDayScore } from '../lib/scores';
import { ApiClientError } from '../lib/api';
import { SkeletonRows } from '../components/Skeleton';
import { formatDayLabel, formatKcal, formatTime, roundKcal } from '../lib/format';

const entryKcal = (e: Entry) => e.items.reduce((sum, it) => sum + it.kcal, 0);

interface SlotSectionProps {
  slot: Slot;
  label: string;
  entries: Entry[];
  onOpen: (entry: Entry) => void;
  onDelete: (id: string) => void;
}

function SlotSection({ slot, label, entries, onOpen, onDelete }: SlotSectionProps) {
  const navigate = useNavigate();
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <section className="border-t border-hairline-soft py-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] uppercase tracking-[0.1em] text-ink-quiet">{label}</h2>
        {entries.length === 0 && (
          <button
            type="button"
            onClick={() => navigate('/add', { state: { slot } })}
            className="-my-2 min-h-[40px] px-2 py-2 text-[14px] text-accent"
          >
            + Log
          </button>
        )}
      </div>

      {entries.map((entry) => (
        <div key={entry.id} className="mt-2">
          <div className="flex items-baseline justify-between gap-3">
            <button type="button" onClick={() => onOpen(entry)} className="min-w-0 text-left">
              <span className="block truncate text-[16px] text-ink">{entryLabel(entry.items)}</span>
              <span className="mt-0.5 block text-[12px] text-ink-muted">
                {entry.items.length} item{entry.items.length === 1 ? '' : 's'} ·{' '}
                {formatTime(new Date(entry.logged_at))}
              </span>
            </button>
            <span className="shrink-0 font-mono text-[15px] text-ink-quiet">
              {roundKcal(entryKcal(entry))}
            </span>
          </div>
          {confirmId === entry.id ? (
            <div className="mt-1 flex items-center gap-3 text-[13px]">
              <span className="text-ink-quiet">Delete this entry?</span>
              <button
                type="button"
                onClick={() => {
                  onDelete(entry.id);
                  setConfirmId(null);
                }}
                className="font-semibold text-destructive"
              >
                Delete
              </button>
              <button type="button" onClick={() => setConfirmId(null)} className="text-ink-quiet">
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmId(entry.id)}
              className="mt-1 min-h-[32px] py-1 text-[13px] text-ink-muted"
            >
              Remove
            </button>
          )}
        </div>
      ))}
    </section>
  );
}

export function DayView() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') ?? toDateKey(new Date());

  const [data, setData] = useState<DayEntries | null>(null);
  const [score, setScore] = useState<DailyScore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [day, dayScore] = await Promise.all([getDayEntries(date), getDayScore(date)]);
      setData(day);
      setScore(dayScore.score);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not load this day.');
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void load();
  }, [load]);

  const go = (days: number) => setParams({ date: shiftDateKey(date, days) });

  const openEntry = (entry: Entry) =>
    navigate('/confirm', {
      state: {
        entryId: entry.id,
        slot: entry.slot,
        date: entry.date,
        loggedAt: entry.logged_at,
        items: entry.items,
      },
    });

  const removeEntry = async (id: string) => {
    try {
      await deleteEntry(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not delete that entry.');
    }
  };

  const entries = data?.entries ?? [];
  const isEmpty = !loading && entries.length === 0;

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Previous day"
          className="p-1 text-icon"
        >
          <ChevronLeft size={22} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <div className="text-center">
          <h1 className="text-[16px] font-semibold text-ink">{formatDayLabel(date)}</h1>
          <div className="text-[12px] text-ink-muted">{date}</div>
        </div>
        <button type="button" onClick={() => go(1)} aria-label="Next day" className="p-1 text-icon">
          <ChevronRight size={22} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>

      {error && (
        <p className="mt-4 text-[13px] text-danger">
          {error}{' '}
          <button type="button" onClick={() => void load()} className="underline">
            Try again
          </button>
        </p>
      )}

      {loading && !error && <SkeletonRows rows={5} />}

      {!isEmpty && score && !score.complete && entries.length > 0 && (
        <p className="mt-4 rounded-field bg-raised px-3 py-2 text-[13px] leading-[1.5] text-ink-quiet">
          Not scored — a day needs at least two meals and about half a typical day&rsquo;s calories.
        </p>
      )}

      {!loading && isEmpty && (
        <p className="mt-10 text-[16px] leading-[1.5] text-ink-quiet">Nothing logged this day.</p>
      )}

      {!loading && !isEmpty && (
        <>
          <div className="mt-6">
            {SLOTS.map(({ value, label }) => (
              <SlotSection
                key={value}
                slot={value}
                label={label}
                entries={entries.filter((e) => e.slot === value)}
                onOpen={openEntry}
                onDelete={removeEntry}
              />
            ))}
          </div>

          <div className="mt-6 flex items-baseline justify-between border-t border-hairline-soft pt-4">
            <span className="text-[13px] uppercase tracking-[0.1em] text-ink-quiet">Day total</span>
            <span className="font-mono text-[20px] font-semibold text-ink">
              {formatKcal(data?.total_kcal ?? 0)} kcal
            </span>
          </div>
        </>
      )}
    </div>
  );
}
