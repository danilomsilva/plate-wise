import { Navigate, useLocation, useNavigate } from 'react-router';
import type { ResolvedItem, Slot } from '@platewise/shared';
import { ScreenLayout } from '../components/ScreenLayout';
import { slotLabel } from '../lib/entries';
import { formatKcal, formatTime } from '../lib/format';

export interface ConfirmState {
  slot: Slot;
  text: string;
  loggedAt: string;
  items: ResolvedItem[];
}

function ItemRow({ item }: { item: ResolvedItem }) {
  return (
    <li className="grid grid-cols-[1fr_auto_56px] items-baseline gap-3 py-4">
      <div className="min-w-0">
        <p className="truncate text-[17px] leading-[1.3] text-ink">{item.name}</p>
        {item.estimated && (
          <p className="mt-1 text-[11px] uppercase tracking-[0.1em] text-ink-quiet">
            Estimated · no match
          </p>
        )}
      </div>
      <span
        className={
          item.assumed_quantity
            ? 'border-b border-dotted border-ink-hint pb-0.5 font-mono text-[15px] text-ink-quiet'
            : 'font-mono text-[15px] text-ink'
        }
      >
        {item.quantity} {item.unit}
      </span>
      <span className="text-right font-mono text-[16px] text-ink-quiet">
        {item.estimated ? '~' : ''}
        {item.kcal}
      </span>
    </li>
  );
}

// F2c: display + running total + action buttons. Inline editing, remove, add,
// swap and the Re-describe re-parse are wired in F2d; Save persists in F3.
export function Confirm() {
  const navigate = useNavigate();
  const state = useLocation().state as ConfirmState | null;

  if (!state) return <Navigate to="/add" replace />;

  const { slot, text, loggedAt, items } = state;
  const total = items.reduce((sum, it) => sum + it.kcal, 0);
  const hasAssumed = items.some((it) => it.assumed_quantity);
  const empty = items.length === 0;

  return (
    <ScreenLayout
      onBack={() => navigate('/add')}
      footer={
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={empty}
            className="flex h-[52px] w-full items-center justify-center rounded-[18px] bg-accent text-[17px] font-semibold text-page transition-colors hover:bg-accent-hover disabled:bg-disabled disabled:text-ink-faint"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => navigate('/add')}
            className="text-[15px] text-accent"
          >
            Re-describe
          </button>
        </div>
      }
    >
      <h1 className="text-[27px] font-semibold tracking-[-0.02em] text-ink">{slotLabel(slot)}</h1>
      <p className="mt-1 font-mono text-[14px] text-ink-muted">
        Today · {formatTime(new Date(loggedAt))}
      </p>
      <p className="mt-2 text-[15px] leading-[1.4] text-ink-quiet text-pretty">
        &ldquo;{text}&rdquo;
      </p>

      {empty ? (
        <div className="mt-8 flex flex-col gap-3">
          <p className="text-[17px] leading-[1.4] text-ink">
            There isn&rsquo;t enough there to identify anything yet.
          </p>
          <p className="text-[15px] leading-[1.5] text-ink-quiet">
            Try naming the foods and roughly how much — for example &ldquo;200g rice, black beans, a
            fried egg&rdquo;.
          </p>
        </div>
      ) : (
        <>
          <ul className="mt-6 divide-y divide-hairline-soft border-t border-hairline-soft">
            {items.map((item, i) => (
              <ItemRow key={`${item.name}-${i}`} item={item} />
            ))}
          </ul>

          {hasAssumed && (
            <p className="mt-4 text-[13px] leading-[1.5] text-ink-quiet">
              Dotted quantities were assumed.
            </p>
          )}

          <div className="mt-7 flex items-baseline justify-between border-t border-hairline-soft pt-5">
            <span className="text-[13px] uppercase tracking-[0.1em] text-ink-quiet">Total</span>
            <span className="font-mono text-[22px] font-semibold text-ink">
              around {formatKcal(total)} kcal
            </span>
          </div>
          <p className="mt-2 text-[13px] leading-[1.5] text-ink-quiet">
            Rounded to the nearest 50. Food estimates are approximate.
          </p>
        </>
      )}
    </ScreenLayout>
  );
}
