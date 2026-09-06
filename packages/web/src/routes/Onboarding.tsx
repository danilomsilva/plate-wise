import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Sex } from '@platewise/shared';
import { Button } from '../components/Button';
import { ProgressDots } from '../components/ProgressDots';
import { ScreenLayout } from '../components/ScreenLayout';
import { DobStep } from './onboarding/DobStep';
import { NameStep } from './onboarding/NameStep';
import { SexStep } from './onboarding/SexStep';

const STEPS = ['name', 'dob', 'sex', 'height', 'weight', 'activity'] as const;

function ageFromIso(iso: string): number | null {
  if (!iso) return null;
  const dob = new Date(iso);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age;
}

export function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  const [displayName, setDisplayName] = useState('');
  const [dob, setDob] = useState('');
  const [sex, setSex] = useState<Sex | null>(null);

  const age = ageFromIso(dob);
  const valid: Record<(typeof STEPS)[number], boolean> = {
    name: displayName.trim().length > 0,
    dob: age !== null && age >= 13 && age <= 120,
    sex: sex !== null,
    height: true, // built in 5b-ii
    weight: true, // built in 5b-ii
    activity: true, // built in 5b-iii
  };

  const current = STEPS[step] ?? STEPS[0];
  const back = () => (step === 0 ? navigate('/welcome') : setStep((s) => s - 1));
  const next = () => (step === STEPS.length - 1 ? navigate('/') : setStep((s) => s + 1));

  return (
    <ScreenLayout
      onBack={back}
      headerRight={<ProgressDots total={STEPS.length} current={step} />}
      footer={
        <Button onClick={next} disabled={!valid[current]}>
          Continue
        </Button>
      }
    >
      {current === 'name' && <NameStep value={displayName} onChange={setDisplayName} />}
      {current === 'dob' && <DobStep value={dob} onChange={setDob} />}
      {current === 'sex' && <SexStep value={sex} onChange={setSex} />}
      {(current === 'height' || current === 'weight' || current === 'activity') && (
        <h1 className="text-[26px] font-semibold tracking-[-0.015em] text-ink">
          Step {step + 1}: {current}
        </h1>
      )}
    </ScreenLayout>
  );
}
