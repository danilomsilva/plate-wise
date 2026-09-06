import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Slot } from '@platewise/shared';
import { SLOTS, slotLabel } from '../lib/entries';

interface SlotPickerProps {
  value: Slot;
  onChange: (slot: Slot) => void;
}

/** The meal-slot title ("Lunch ▾"); tap to reveal the four choices. */
export function SlotPicker({ value, onChange }: SlotPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-1.5 text-[27px] font-semibold tracking-[-0.02em] text-ink"
      >
        {slotLabel(value)}
        <ChevronDown size={18} className="text-ink-muted" aria-hidden="true" />
      </button>

      {open && (
        <div role="radiogroup" aria-label="Meal slot" className="mt-3 flex flex-wrap gap-2">
          {SLOTS.map((s) => {
            const selected = s.value === value;
            return (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  onChange(s.value);
                  setOpen(false);
                }}
                className={`rounded-field px-3.5 py-2 text-[14px] ${
                  selected
                    ? 'border-[1.5px] border-accent font-semibold text-ink'
                    : 'border border-hairline text-ink-quiet'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
