import { StepHeading } from '../../components/StepHeading';
import { TextField } from '../../components/TextField';

interface NameStepProps {
  value: string;
  onChange: (value: string) => void;
}

export function NameStep({ value, onChange }: NameStepProps) {
  return (
    <>
      <StepHeading
        title="What should we call you?"
        reason="A first name or nickname is fine — it's shown on meals you share with your household."
      />
      <div className="mt-8">
        <TextField
          label="Your name"
          autoComplete="given-name"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </>
  );
}
