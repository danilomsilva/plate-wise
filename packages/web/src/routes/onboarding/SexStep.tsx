import type { Sex } from '@platewise/shared';
import { ChoiceCardGroup } from '../../components/ChoiceCardGroup';
import { StepHeading } from '../../components/StepHeading';

interface SexStepProps {
  value: Sex | null;
  onChange: (value: Sex) => void;
}

export function SexStep({ value, onChange }: SexStepProps) {
  return (
    <>
      <StepHeading
        title="Sex at birth"
        reason="The energy equation uses different constants for male and female bodies — that's the only reason this is asked, and the only use it's put to."
      />
      <div className="mt-8">
        <ChoiceCardGroup<Sex>
          label="Sex at birth"
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
          ]}
          value={value}
          onChange={onChange}
        />
      </div>
    </>
  );
}
