import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { DailyScore, DayEntries, Entry } from '@platewise/shared';
import { SLOTS, entryLabel, getDayEntries, toDateKey } from '../lib/entries';
import { getDayScore, indexRead } from '../lib/scores';
import { ApiClientError } from '../lib/api';
import { formatKcal } from '../lib/format';
import { SkeletonRows } from '../components/Skeleton';
import { useSession } from '../session/session';

const entryKcal = (e: Entry) => e.items.reduce((sum, it) => sum + it.kcal, 0);

export function Home() {
  const navigate = useNavigate();
  const { state } = useSession();
  const name = state.status === 'authed' ? state.profile.display_name : '';
  const today = toDateKey(new Date());

  const [data, setData] = useState<DayEntries | null>(null);
  const [score, setScore] = useState<DailyScore | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getDayEntries(today), getDayScore(today)])
      .then(([day, dayScore]) => {
        setData(day);
        setScore(dayScore.score);
      })
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : 'Could not load today.'),
      );
  }, [today]);

  const entries = data?.entries ?? [];
  const nothingLogged = data !== null && entries.length === 0;

  return (
    <div className="flex flex-col pb-6">
      <h1 className="text-[22px] font-semibold tracking-[-0.015em] text-ink">
        {name ? `Hi, ${name}` : 'Today'}
      </h1>

      {error && <p className="mt-4 text-[13px] text-danger">{error}</p>}

      {!data && !error && <SkeletonRows rows={5} />}

      {data && nothingLogged && (
        <div className="mt-10 flex flex-col gap-3">
          <p className="text-[20px] leading-[1.4] text-ink">Nothing logged yet today.</p>
          <p className="text-[15px] leading-[1.5] text-ink-quiet">
            The first meal starts your index — there&rsquo;s nothing to show until then.
          </p>
        </div>
      )}

      {data && !nothingLogged && (
        <>
          {score && (
            <button
              type="button"
              onClick={() => navigate(`/breakdown?date=${today}`)}
              className="mt-6 flex items-baseline gap-3 text-left"
              disabled={!score.complete}
            >
              <span
                className={`font-mono text-[44px] font-semibold tracking-[-0.02em] ${
                  score.complete ? 'text-ink' : 'text-ink-hint'
                }`}
              >
                {score.complete ? score.index : '—'}
              </span>
              <span className="text-[15px] leading-[1.4] text-ink-quiet text-pretty">
                {score.complete ? `${indexRead(score)} — tap for detail` : indexRead(score)}
              </span>
            </button>
          )}

          {score && !score.complete && (
            <p className="mt-2 text-[12px] leading-[1.5] text-ink-muted">
              Log another meal and today fills in — it won&rsquo;t count toward your trends either
              way.
            </p>
          )}

          <div className="mt-5 flex items-baseline justify-between">
            <span className="font-mono text-[15px] text-ink-quiet">
              around {formatKcal(data?.total_kcal ?? 0)} kcal
            </span>
            <span className="text-[13px] text-ink-muted">
              usually ~{formatKcal(score?.maintenance_kcal_at_time ?? 0)}
            </span>
          </div>

          <div className="mt-6 border-t border-hairline-soft">
            {SLOTS.map(({ value, label }) => {
              const slotEntries = entries.filter((e) => e.slot === value);
              return (
                <div
                  key={value}
                  className="flex items-center justify-between border-b border-hairline-soft py-3.5"
                >
                  {slotEntries.length > 0 ? (
                    <>
                      <div className="min-w-0">
                        <div className="text-[16px] text-ink">{label}</div>
                        <div className="mt-0.5 truncate text-[13px] text-ink-muted">
                          {slotEntries.map((e) => entryLabel(e.items)).join(' · ')}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[15px] text-ink-quiet">
                        {formatKcal(slotEntries.reduce((s, e) => s + entryKcal(e), 0))}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[16px] text-ink-muted">{label}</span>
                      <button
                        type="button"
                        onClick={() => navigate('/add', { state: { slot: value } })}
                        className="-my-2 min-h-[40px] px-2 py-2 text-[14px] text-accent"
                      >
                        + Log
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => navigate('/add')}
        className="mt-8 flex h-[52px] w-full items-center justify-center rounded-field bg-accent text-[17px] font-semibold text-page transition-colors hover:bg-accent-hover"
      >
        Add an entry
      </button>
    </div>
  );
}
