import { Navigate, useLocation, useNavigate } from 'react-router';
import type { ResolvedItem, Slot } from '@platewise/shared';
import { ScreenLayout } from '../components/ScreenLayout';
import { slotLabel } from '../lib/entries';

export interface ConfirmState {
  slot: Slot;
  text: string;
  loggedAt: string;
  items: ResolvedItem[];
}

// Minimal display for now — the full confirm screen (item editing, totals,
// actions) is built in F2c.
export function Confirm() {
  const navigate = useNavigate();
  const state = useLocation().state as ConfirmState | null;

  if (!state) return <Navigate to="/add" replace />;

  return (
    <ScreenLayout onBack={() => navigate('/add')}>
      <h1 className="text-[27px] font-semibold tracking-[-0.02em] text-ink">
        {slotLabel(state.slot)}
      </h1>
      <p className="mt-1 text-[14px] text-ink-muted">&ldquo;{state.text}&rdquo;</p>

      {state.items.length === 0 ? (
        <p className="mt-6 text-[15px] text-ink-quiet">Nothing was parsed from that.</p>
      ) : (
        <ul className="mt-6 flex flex-col divide-y divide-hairline-soft border-y border-hairline-soft">
          {state.items.map((item, i) => (
            <li key={`${item.name}-${i}`} className="flex items-baseline justify-between py-4">
              <span className="text-[17px] text-ink">{item.name}</span>
              <span className="font-mono text-[15px] text-ink-quiet">
                {item.quantity} {item.unit} · {item.kcal} kcal
              </span>
            </li>
          ))}
        </ul>
      )}
    </ScreenLayout>
  );
}
