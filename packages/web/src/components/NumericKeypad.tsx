import { Delete } from 'lucide-react';

interface NumericKeypadProps {
  value: string;
  onChange: (v: string) => void;
  onDone: () => void;
  maxLength?: number;
  doneDisabled?: boolean;
}

const DIGIT_KEY =
  'flex h-[46px] items-center justify-center rounded-lg bg-raised text-2xl text-ink shadow-[0_1px_0_rgba(46,43,38,0.2)]';

export function NumericKeypad({
  value,
  onChange,
  onDone,
  maxLength = 3,
  doneDisabled = false,
}: NumericKeypadProps) {
  const press = (d: string) => {
    if (value === '' && d === '0') return;
    if (value.length < maxLength) onChange(value + d);
  };
  const del = () => onChange(value.slice(0, -1));

  return (
    <div className="border-t border-hairline bg-keypad-tray px-1.5 pt-2 pb-3">
      <div className="flex justify-end pb-2">
        <button
          type="button"
          onClick={onDone}
          disabled={doneDisabled}
          className="px-2.5 py-1.5 text-[16px] font-semibold text-accent disabled:text-ink-faint"
        >
          Done
        </button>
      </div>
      <div className="grid grid-cols-3 gap-x-1.5 gap-y-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => press(d)} className={DIGIT_KEY}>
            {d}
          </button>
        ))}
        <div className="h-[46px] rounded-lg bg-keypad-key-muted" aria-hidden="true" />
        <button type="button" onClick={() => press('0')} className={DIGIT_KEY}>
          0
        </button>
        <button
          type="button"
          onClick={del}
          aria-label="Delete"
          className="flex h-[46px] items-center justify-center rounded-lg bg-keypad-key-muted"
        >
          <Delete size={20} className="text-ink-quiet" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
