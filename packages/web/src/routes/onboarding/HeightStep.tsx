import { NumericKeypad } from '../../components/NumericKeypad';
import { StepHeading } from '../../components/StepHeading';

interface HeightStepProps {
  value: string;
  onChange: (v: string) => void;
  onDone: () => void;
  doneDisabled: boolean;
}

export function HeightStep({ value, onChange, onDone, doneDisabled }: HeightStepProps) {
  return (
    <div className="flex flex-1 flex-col">
      <StepHeading
        title="How tall are you?"
        reason="Also part of the same equation, in centimetres."
      />
      <div className="mt-8 flex items-baseline justify-center gap-2">
        <span className="font-mono text-[52px] font-semibold tracking-[-0.02em] text-ink">
          {value || '—'}
        </span>
        <span className="text-[20px] text-ink-muted">cm</span>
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
