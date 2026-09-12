import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Plus, X } from 'lucide-react';
import type { EntrySource, ResolvedItem, Slot } from '@platewise/shared';
import { ScreenLayout } from '../components/ScreenLayout';
import { ApiClientError } from '../lib/api';
import {
  alternativesFor,
  parseEntry,
  saveEntry,
  slotLabel,
  toDateKey,
  updateEntry,
  type FoodOption,
} from '../lib/entries';
import { formatDayLabel, formatKcal, formatTime, round5 } from '../lib/format';

export interface ConfirmState {
  slot: Slot;
  text?: string;
  loggedAt: string;
  items: ResolvedItem[];
  entryId?: string; // set when editing an existing entry
  date?: string; // YYYY-MM-DD; supplied when editing
  source?: EntrySource; // 'typed' (default) or 'repeat' for a re-logged suggestion
  copiedFromEntryId?: string;
}

interface Rate {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

interface EditItem extends ResolvedItem {
  key: string;
  // Per-unit rates, derived once, so quantity edits recompute kcal/macros
  // without compounding rounding. Null for manually added (unresolved) items.
  rate: Rate | null;
  added?: boolean;
}

let keySeq = 0;
const newKey = () => `it-${keySeq++}`;

const rateOf = (kcal: number, p: number, c: number, f: number, qty: number): Rate | null =>
  qty > 0 ? { kcal: kcal / qty, protein_g: p / qty, carbs_g: c / qty, fat_g: f / qty } : null;

function fromResolved(item: ResolvedItem): EditItem {
  return {
    ...item,
    key: newKey(),
    rate: rateOf(item.kcal, item.protein_g, item.carbs_g, item.fat_g, item.quantity),
  };
}

function fromOption(opt: FoodOption): EditItem {
  return {
    key: newKey(),
    name: opt.name,
    quantity: opt.quantity,
    unit: opt.unit,
    kcal: opt.kcal,
    protein_g: opt.protein_g,
    carbs_g: opt.carbs_g,
    fat_g: opt.fat_g,
    nova_group: opt.nova_group,
    nova_source: 'database',
    food_group: opt.food_group,
    assumed_quantity: false,
    estimated: false,
    confidence: 0.9,
    rate: rateOf(opt.kcal, opt.protein_g, opt.carbs_g, opt.fat_g, opt.quantity),
  };
}

function applyQuantity(item: EditItem, quantity: number): EditItem {
  if (!item.rate) return { ...item, quantity };
  return {
    ...item,
    quantity,
    kcal: round5(item.rate.kcal * quantity),
    protein_g: Math.round(item.rate.protein_g * quantity),
    carbs_g: Math.round(item.rate.carbs_g * quantity),
    fat_g: Math.round(item.rate.fat_g * quantity),
    assumed_quantity: false,
  };
}

interface ItemRowProps {
  item: EditItem;
  onQuantity: (qty: number) => void;
  onSwap: (opt: FoodOption) => void;
  onRemove: () => void;
}

function ItemRow({ item, onQuantity, onSwap, onRemove }: ItemRowProps) {
  const [editingQty, setEditingQty] = useState(false);
  const [draft, setDraft] = useState(String(item.quantity));
  const [open, setOpen] = useState(false);

  const commit = () => {
    const n = Number(draft);
    if (Number.isFinite(n) && n > 0) onQuantity(n);
    else setDraft(String(item.quantity));
    setEditingQty(false);
  };

  const alts = alternativesFor(item);

  return (
    <li className="py-4">
      <div className="grid grid-cols-[1fr_auto_56px] items-baseline gap-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="min-w-0 text-left"
        >
          <span className="block truncate text-[17px] leading-[1.3] text-ink">{item.name}</span>
          {item.added ? (
            <span className="mt-1 block text-[11px] uppercase tracking-[0.1em] text-ink-quiet">
              Added · not counted yet
            </span>
          ) : (
            item.estimated && (
              <span className="mt-1 block text-[11px] uppercase tracking-[0.1em] text-ink-quiet">
                Estimated · no match
              </span>
            )
          )}
        </button>

        {editingQty ? (
          <span className="flex items-center gap-1">
            <input
              autoFocus
              inputMode="decimal"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit();
                if (e.key === 'Escape') {
                  setDraft(String(item.quantity));
                  setEditingQty(false);
                }
              }}
              aria-label={`Quantity for ${item.name}`}
              className="w-14 rounded-lg border-[1.5px] border-accent bg-raised px-2 py-1 text-right font-mono text-[15px] text-ink outline-none"
            />
            <span className="font-mono text-[15px] text-ink-quiet">{item.unit}</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(String(item.quantity));
              setEditingQty(true);
            }}
            aria-label={`Edit quantity for ${item.name}`}
            className={
              item.assumed_quantity
                ? 'border-b border-dotted border-ink-hint pb-0.5 font-mono text-[15px] text-ink-quiet'
                : 'font-mono text-[15px] text-ink'
            }
          >
            {item.quantity} {item.unit}
          </button>
        )}

        <span className="text-right font-mono text-[16px] text-ink-quiet">
          {item.added ? '—' : `${item.estimated ? '~' : ''}${Math.round(item.kcal)}`}
        </span>
      </div>

      {open && (
        <div className="mt-3 flex flex-col gap-3 rounded-field bg-raised p-3">
          {!item.added && alts.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] uppercase tracking-[0.1em] text-ink-quiet">
                Swap for
              </span>
              <div className="flex flex-wrap gap-2">
                {alts.map((alt) => (
                  <button
                    key={alt.name}
                    type="button"
                    onClick={() => {
                      onSwap(alt);
                      setOpen(false);
                    }}
                    className="rounded-field border border-hairline px-3 py-1.5 text-[13px] text-ink-quiet"
                  >
                    {alt.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onRemove}
            className="flex items-center gap-1.5 self-start text-[14px] text-destructive"
          >
            <X size={15} aria-hidden="true" /> Remove
          </button>
        </div>
      )}
    </li>
  );
}

function AddItemForm({
  onAdd,
  onResolve,
}: {
  onAdd: (name: string, quantity: number, unit: 'g' | 'ml') => void;
  // When set (prefilled from a suggestion), a new item is parsed for resolution
  // instead of entering the list uncounted.
  onResolve?: (text: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [unit, setUnit] = useState<'g' | 'ml'>('g');
  const [working, setWorking] = useState(false);

  const reset = () => {
    setName('');
    setQty('');
    setUnit('g');
    setWorking(false);
    setOpen(false);
  };

  async function submit(trimmed: string, amount: number) {
    if (onResolve) {
      setWorking(true);
      const ok = await onResolve(`${amount}${unit} ${trimmed}`);
      if (ok) {
        reset();
        return;
      }
      setWorking(false);
    }
    onAdd(trimmed, amount, unit);
    reset();
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 flex items-center gap-1.5 py-2 text-[16px] text-accent"
      >
        <Plus size={18} aria-hidden="true" /> Add an item
      </button>
    );
  }

  const n = Number(qty);
  const valid = name.trim().length > 0 && Number.isFinite(n) && n > 0;

  return (
    <div className="mt-3 flex flex-col gap-2.5 rounded-field bg-raised p-3">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Item name"
        aria-label="Item name"
        className="w-full rounded-lg border border-hairline bg-page px-3 py-2 text-[15px] text-ink outline-none placeholder:text-ink-faint focus:border-accent"
      />
      <div className="flex gap-2">
        <input
          inputMode="decimal"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          placeholder="Amount"
          aria-label="Amount"
          className="w-24 rounded-lg border border-hairline bg-page px-3 py-2 text-right font-mono text-[15px] text-ink outline-none placeholder:text-ink-faint focus:border-accent"
        />
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as 'g' | 'ml')}
          aria-label="Unit"
          className="rounded-lg border border-hairline bg-page px-2 py-2 text-[15px] text-ink outline-none"
        >
          <option value="g">g</option>
          <option value="ml">ml</option>
        </select>
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          disabled={!valid || working}
          onClick={() => void submit(name.trim(), n)}
          className="text-[15px] font-semibold text-accent disabled:text-ink-faint"
        >
          {working ? 'Adding…' : 'Add'}
        </button>
        <button type="button" onClick={reset} className="text-[15px] text-ink-quiet">
          Cancel
        </button>
      </div>
    </div>
  );
}

function toResolved(it: EditItem): ResolvedItem {
  return {
    name: it.name,
    quantity: it.quantity,
    unit: it.unit,
    kcal: it.kcal,
    protein_g: it.protein_g,
    carbs_g: it.carbs_g,
    fat_g: it.fat_g,
    nova_group: it.nova_group,
    nova_source: it.nova_source,
    food_group: it.food_group,
    assumed_quantity: it.assumed_quantity,
    estimated: it.estimated,
    confidence: it.confidence,
  };
}

// Quantity editing (local kcal/macro recompute), remove, add, swap, editable
// date/time, and Save (POST for a new entry, PATCH when editing an existing one).
export function Confirm() {
  const navigate = useNavigate();
  const state = useLocation().state as ConfirmState | null;
  const [items, setItems] = useState<EditItem[]>(() =>
    state ? state.items.map(fromResolved) : [],
  );
  const [date, setDate] = useState(() =>
    state ? (state.date ?? toDateKey(new Date(state.loggedAt))) : toDateKey(new Date()),
  );
  const [time, setTime] = useState(() => formatTime(state ? new Date(state.loggedAt) : new Date()));
  const [editingWhen, setEditingWhen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!state) return <Navigate to="/add" replace />;

  const { slot, text, entryId, source, copiedFromEntryId } = state;
  const editing = Boolean(entryId);
  const total = items.reduce((sum, it) => sum + it.kcal, 0);
  const hasAssumed = items.some((it) => it.assumed_quantity);
  const empty = items.length === 0;

  async function save() {
    if (empty || saving) return;
    setSaving(true);
    setSaveError(null);
    const logged_at = new Date(`${date}T${time}`).toISOString();
    const payload = items.map(toResolved);
    try {
      if (entryId) {
        await updateEntry(entryId, { slot, date, logged_at, items: payload });
      } else {
        await saveEntry({
          slot,
          date,
          logged_at,
          source: source ?? 'typed',
          ...(copiedFromEntryId ? { copied_from_entry_id: copiedFromEntryId } : {}),
          items: payload,
        });
      }
      navigate(`/day?date=${date}`);
    } catch (err) {
      setSaveError(err instanceof ApiClientError ? err.message : 'Could not save. Try again.');
      setSaving(false);
    }
  }

  const setQuantity = (key: string, qty: number) =>
    setItems((list) => list.map((it) => (it.key === key ? applyQuantity(it, qty) : it)));
  const swap = (key: string, opt: FoodOption) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...fromOption(opt), key } : it)));
  const remove = (key: string) => setItems((list) => list.filter((it) => it.key !== key));
  const add = (name: string, quantity: number, unit: 'g' | 'ml') =>
    setItems((list) => [
      ...list,
      {
        key: newKey(),
        name,
        quantity,
        unit,
        kcal: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
        nova_group: 4,
        nova_source: 'llm',
        food_group: 'other',
        assumed_quantity: false,
        estimated: false,
        confidence: 0,
        rate: null,
        added: true,
      },
    ]);

  const addResolved = (resolved: ResolvedItem[]) =>
    setItems((list) => [...list, ...resolved.map(fromResolved)]);

  // Prefilled from a suggestion: resolve a newly added item via the parser
  // rather than letting it enter the list uncounted.
  const resolveNewItem = copiedFromEntryId
    ? async (itemText: string): Promise<boolean> => {
        try {
          const res = await parseEntry({ slot, text: itemText });
          if (res.items.length === 0) return false;
          addResolved(res.items);
          return true;
        } catch {
          return false;
        }
      }
    : undefined;

  const reDescribe = () => navigate('/add', { state: { text, slot } });

  return (
    <ScreenLayout
      onBack={() => navigate('/add')}
      footer={
        <div className="flex flex-col items-center gap-3">
          {saveError && <p className="text-[13px] text-danger">{saveError}</p>}
          <button
            type="button"
            onClick={save}
            disabled={empty || saving}
            className="flex h-[52px] w-full items-center justify-center rounded-[18px] bg-accent text-[17px] font-semibold text-page transition-colors hover:bg-accent-hover disabled:bg-disabled disabled:text-ink-faint"
          >
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Save'}
          </button>
          {!editing && (
            <button type="button" onClick={reDescribe} className="text-[15px] text-accent">
              Re-describe
            </button>
          )}
        </div>
      }
    >
      <h1 className="text-[27px] font-semibold tracking-[-0.02em] text-ink">{slotLabel(slot)}</h1>
      {editingWhen ? (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Entry date"
            className="rounded-lg border border-hairline bg-raised px-2 py-1 font-mono text-[14px] text-ink outline-none"
          />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-label="Entry time"
            className="rounded-lg border border-hairline bg-raised px-2 py-1 font-mono text-[14px] text-ink outline-none"
          />
          <button
            type="button"
            onClick={() => setEditingWhen(false)}
            className="text-[14px] text-accent"
          >
            Done
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEditingWhen(true)}
          className="mt-1 border-b border-dotted border-ink-hint pb-0.5 font-mono text-[14px] text-ink-muted"
        >
          {formatDayLabel(date)} · {time}
        </button>
      )}
      {text && (
        <p className="mt-2 text-[15px] leading-[1.4] text-ink-quiet text-pretty">
          &ldquo;{text}&rdquo;
        </p>
      )}

      {empty ? (
        <div className="mt-8 flex flex-col gap-3">
          <p className="text-[17px] leading-[1.4] text-ink">
            There isn&rsquo;t enough there to identify anything yet.
          </p>
          <p className="text-[15px] leading-[1.5] text-ink-quiet">
            Re-describe the meal, or add the items yourself.
          </p>
          <AddItemForm onAdd={add} onResolve={resolveNewItem} />
        </div>
      ) : (
        <>
          <ul className="mt-6 divide-y divide-hairline-soft border-t border-hairline-soft">
            {items.map((item) => (
              <ItemRow
                key={item.key}
                item={item}
                onQuantity={(q) => setQuantity(item.key, q)}
                onSwap={(opt) => swap(item.key, opt)}
                onRemove={() => remove(item.key)}
              />
            ))}
          </ul>

          <AddItemForm onAdd={add} onResolve={resolveNewItem} />

          {hasAssumed && (
            <p className="mt-4 text-[13px] leading-[1.5] text-ink-quiet">
              Dotted quantities were assumed. Tap one to change it.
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
