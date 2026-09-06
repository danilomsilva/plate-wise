import { NumericKeypad } from '../../components/NumericKeypad';
import { StepHeading } from '../../components/StepHeading';

interface WeightStepProps {
  value: string;
  onChange: (v: string) => void;
  onDone: () => void;
  doneDisabled: boolean;
}

export function WeightStep({ value, onChange, onDone, doneDisabled }: WeightStepProps) {
  return (
    <div className="flex flex-1 flex-col">
      <StepHeading
        title="And your weight?"
        reason="The last input for the equation. Platewise doesn't track, chart, or set goals from your weight, and won't ask again unless you change it here."
      />
      <div className="mt-8 flex items-baseline justify-center gap-2">
        <span className="font-mono text-[52px] font-semibold tracking-[-0.02em] text-ink">
          {value || '—'}
        </span>
        <span className="text-[20px] text-ink-muted">kg</span>
      </div>
      <div className="mt-auto -mx-7">
        <NumericKeypad
          value={value}
          onChange={onChange}
          onDone={onDone}
          doneDisabled={doneDisabled}
        />
      </div>
    </div>
  );
}
