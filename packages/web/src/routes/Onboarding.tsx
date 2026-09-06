import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { ProgressDots } from '../components/ProgressDots';
import { ScreenLayout } from '../components/ScreenLayout';

const STEPS = ['name', 'dob', 'sex', 'height', 'weight', 'activity'] as const;

export function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  const back = () => (step === 0 ? navigate('/welcome') : setStep((s) => s - 1));
  const next = () => (step === STEPS.length - 1 ? navigate('/') : setStep((s) => s + 1));

  return (
    <ScreenLayout
      onBack={back}
      headerRight={<ProgressDots total={STEPS.length} current={step} />}
      footer={<Button onClick={next}>Continue</Button>}
    >
      <h1 className="text-[26px] font-semibold tracking-[-0.015em] text-ink">
        Step {step + 1}: {STEPS[step]}
      </h1>
    </ScreenLayout>
  );
}
