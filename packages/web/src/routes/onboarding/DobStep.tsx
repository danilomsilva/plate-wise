import { StepHeading } from '../../components/StepHeading';
import { TextField } from '../../components/TextField';

interface DobStepProps {
  value: string;
  onChange: (value: string) => void;
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function DobStep({ value, onChange }: DobStepProps) {
  return (
    <>
      <StepHeading
        title="When were you born?"
        reason="Used for age in the energy equation — that's the only reason it's asked."
      />
      <div className="mt-8">
        <TextField
          label="Date of birth"
          type="date"
          max={TODAY_ISO}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </>
  );
}
