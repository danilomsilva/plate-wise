import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { Slot, Suggestion } from '@platewise/shared';
import { ScreenLayout } from '../components/ScreenLayout';
import { SlotPicker } from '../components/SlotPicker';
import { ApiClientError } from '../lib/api';
import { getSuggestions, parseEntry, slotForHour, slotLabel } from '../lib/entries';
import { formatKcal, formatTime } from '../lib/format';

const EXAMPLES = ['chicken salad sandwich and an apple', '200g rice, black beans, a fried egg'];

export function AddEntry() {
  const navigate = useNavigate();
  // Set when arriving via "Re-describe" from the confirm screen.
  const incoming = useLocation().state as { text?: string; slot?: Slot } | null;
  const [now] = useState(() => new Date());
  const [slot, setSlot] = useState<Slot>(() => incoming?.slot ?? slotForHour(now.getHours()));
  const [text, setText] = useState(incoming?.text ?? '');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  const trimmed = text.trim();

  useEffect(() => {
    let live = true;
    getSuggestions(slot)
      .then((list) => {
        if (live) setSuggestions(list);
      })
      .catch(() => {
        if (live) setSuggestions([]);
      });
    return () => {
      live = false;
    };
  }, [slot]);

  async function submit() {
    if (!trimmed || parsing) return;
    setParsing(true);
    setError(null);
    const loggedAt = new Date().toISOString();
    try {
      const res = await parseEntry({ slot, text: trimmed });
      navigate('/confirm', { state: { slot, text: trimmed, loggedAt, items: res.items } });
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Couldn't read the meal — please try again.",
      );
      setParsing(false);
    }
  }

  // A suggestion is confirm-ready — skip the parse call.
  function reLog(sug: Suggestion) {
    navigate('/confirm', {
      state: {
        slot,
        loggedAt: new Date().toISOString(),
        items: sug.items,
        source: sug.logged_by ? 'household' : 'repeat',
        copiedFromEntryId: sug.source_entry_id,
      },
    });
  }

  if (parsing) {
    return (
      <ScreenLayout>
        <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">
          {slotLabel(slot)} · Today · {formatTime(now)}
        </p>
        <p className="mt-[18px] text-[24px] leading-[1.35] tracking-[-0.015em] text-ink text-pretty">
          &ldquo;{trimmed}&rdquo;
        </p>
        <div className="mt-[22px] flex gap-1.5" role="status" aria-label="Reading your meal">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent [animation-delay:150ms]" />
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent [animation-delay:300ms]" />
        </div>
        <p className="mt-3.5 text-[14px] text-ink-muted">Reading your meal…</p>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout
      onBack={() => navigate('/')}
      footer={
        <button
          type="button"
          onClick={submit}
          disabled={!trimmed}
          className="flex h-[52px] w-full items-center justify-center rounded-field bg-accent text-[17px] font-semibold text-page transition-colors hover:bg-accent-hover disabled:bg-disabled disabled:text-ink-faint"
        >
          Continue
        </button>
      }
    >
      <SlotPicker value={slot} onChange={setSlot} />
      <p className="mt-1 text-[14px] text-ink-muted">Today · {formatTime(now)}</p>

      <div className="mt-6 flex gap-[22px] border-b border-hairline-soft">
        <span className="border-b-2 border-accent pb-2.5 text-[15px] font-semibold text-ink">
          Describe
        </span>
        <span className="pb-2.5 text-[15px] text-ink-faint">Photo (soon)</span>
      </div>

      <label htmlFor="meal-text" className="sr-only">
        What did you eat?
      </label>
      <textarea
        id="meal-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="What did you eat?"
        rows={3}
        autoFocus
        className="mt-[18px] min-h-24 w-full resize-none rounded-2xl border-[1.5px] border-hairline bg-raised p-4 text-[16px] leading-[1.45] text-ink outline-none placeholder:text-ink-faint focus:border-accent"
      />

      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}

      {!error && suggestions.length > 0 && (
        <div className="mt-7 flex flex-col gap-2.5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            Recent for {slotLabel(slot).toLowerCase()}
          </p>
          <div className="-mx-7 flex gap-2.5 overflow-x-auto px-7 pb-1">
            {suggestions.map((sug) => (
              <button
                key={sug.source_entry_id}
                type="button"
                onClick={() => reLog(sug)}
                className="flex w-[210px] shrink-0 flex-col gap-1.5 rounded-field border border-hairline bg-raised px-3.5 py-3 text-left"
              >
                <span className="line-clamp-2 text-[15px] leading-[1.3] text-ink">{sug.label}</span>
                <span className="font-mono text-[12px] text-ink-muted">
                  {formatKcal(sug.total_kcal)} kcal
                  {sug.logged_by ? ` · from ${sug.logged_by}` : ` · ×${sug.count}`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!error && suggestions.length === 0 && (
        <div className="mt-7 flex flex-col gap-2.5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Like this</p>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setText(ex)}
              className="rounded-field border border-hairline-soft bg-raised px-4 py-[15px] text-left text-[16px] leading-[1.4] text-accent"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
    </ScreenLayout>
  );
}
