interface Choice<T extends string> {
  value: T;
  label: string;
}

interface ChoiceCardGroupProps<T extends string> {
  label: string;
  options: Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
}

export function ChoiceCardGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: ChoiceCardGroupProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-3">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={`flex-1 rounded-field bg-raised py-[22px] text-center text-[17px] ${
              selected
                ? 'border-[1.5px] border-accent font-semibold text-ink'
                : 'border border-hairline text-ink-quiet'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
