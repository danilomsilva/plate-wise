import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Sex } from '@platewise/shared';
import { Button } from '../components/Button';
import { ProgressDots } from '../components/ProgressDots';
import { ScreenLayout } from '../components/ScreenLayout';
import { ApiClientError } from '../lib/api';
import { updateProfile } from '../lib/profile';
import { ACTIVITY_LEVELS } from '../lib/activity';
import { useSession } from '../session/session';
import { ActivityStep } from './onboarding/ActivityStep';
import { DobStep } from './onboarding/DobStep';
import { EstimateReveal } from './onboarding/EstimateReveal';
import { HeightStep } from './onboarding/HeightStep';
import { NameStep } from './onboarding/NameStep';
import { SexStep } from './onboarding/SexStep';
import { WeightStep } from './onboarding/WeightStep';

const STEPS = ['name', 'dob', 'sex', 'height', 'weight', 'activity'] as const;
const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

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
  const session = useSession();
  const [step, setStep] = useState(0);

  const [displayName, setDisplayName] = useState('');
  const [dob, setDob] = useState('');
  const [sex, setSex] = useState<Sex | null>(null);
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [activityIndex, setActivityIndex] = useState(2);

  const [maintenanceKcal, setMaintenanceKcal] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const age = ageFromIso(dob);
  const h = Number(heightCm);
  const w = Number(weightKg);
  const valid: Record<(typeof STEPS)[number], boolean> = {
    name: displayName.trim().length > 0,
    dob: age !== null && age >= 13 && age <= 120,
    sex: sex !== null,
    height: h >= 80 && h <= 250,
    weight: w >= 25 && w <= 400,
    activity: true,
  };

  const current = STEPS[step] ?? STEPS[0];
  const usesKeypad = current === 'height' || current === 'weight';
  const back = () => (step === 0 ? navigate('/welcome') : setStep((s) => s - 1));
  const next = () => (step === STEPS.length - 1 ? navigate('/') : setStep((s) => s + 1));

  async function submit() {
    if (sex === null) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await updateProfile({
        display_name: displayName.trim(),
        date_of_birth: dob,
        sex_at_birth: sex,
        height_cm: Number(heightCm),
        weight_kg: Number(weightKg),
        activity_level: ACTIVITY_LEVELS[activityIndex]?.level ?? 'moderate',
        timezone: TIMEZONE,
      });
      session.set(res);
      setMaintenanceKcal(res.profile.maintenance_kcal);
    } catch (err) {
      setSubmitError(err instanceof ApiClientError ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  if (maintenanceKcal !== null) {
    return <EstimateReveal kcal={maintenanceKcal} onContinue={() => navigate('/')} />;
  }

  return (
    <ScreenLayout
      onBack={back}
      headerRight={<ProgressDots total={STEPS.length} current={step} />}
      footer={
        usesKeypad ? undefined : current === 'activity' ? (
          <div className="space-y-2">
            {submitError && <p className="text-[13px] text-danger">{submitError}</p>}
            <Button onClick={submit} disabled={submitting}>
              {submitting ? 'Working…' : 'See my estimate'}
            </Button>
          </div>
        ) : (
          <Button onClick={next} disabled={!valid[current]}>
            Continue
          </Button>
        )
      }
    >
      {current === 'name' && <NameStep value={displayName} onChange={setDisplayName} />}
      {current === 'dob' && <DobStep value={dob} onChange={setDob} />}
      {current === 'sex' && <SexStep value={sex} onChange={setSex} />}
      {current === 'height' && (
        <HeightStep
          value={heightCm}
          onChange={setHeightCm}
          onDone={next}
          doneDisabled={!valid.height}
        />
      )}
      {current === 'weight' && (
        <WeightStep
          value={weightKg}
          onChange={setWeightKg}
          onDone={next}
          doneDisabled={!valid.weight}
        />
      )}
      {current === 'activity' && (
        <ActivityStep index={activityIndex} onChange={setActivityIndex} timezone={TIMEZONE} />
      )}
    </ScreenLayout>
  );
}
