import { useState } from 'react';
import type { MeResponse, Profile, Sex } from '@platewise/shared';
import { TextField } from '../../components/TextField';
import { ACTIVITY_LEVELS } from '../../lib/activity';
import { ApiClientError } from '../../lib/api';
import { updateProfile } from '../../lib/profile';

const fieldClass =
  'w-full rounded-field border border-hairline bg-raised px-4 py-[13px] text-[15px] text-ink outline-none focus:border-accent';

export function ProfileForm({
  profile,
  onSaved,
  onCancel,
}: {
  profile: Profile;
  onSaved: (me: MeResponse) => void;
  onCancel: () => void;
}) {
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [dob, setDob] = useState(profile.date_of_birth);
  const [sex, setSex] = useState<Sex>(profile.sex_at_birth);
  const [height, setHeight] = useState(String(profile.height_cm));
  const [weight, setWeight] = useState(String(profile.weight_kg));
  const [activity, setActivity] = useState(profile.activity_level);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const h = Number(height);
  const w = Number(weight);
  const valid =
    displayName.trim().length > 0 && dob !== '' && h >= 80 && h <= 250 && w >= 25 && w <= 400;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const me = await updateProfile({
        display_name: displayName.trim(),
        date_of_birth: dob,
        sex_at_birth: sex,
        height_cm: h,
        weight_kg: w,
        activity_level: activity,
        timezone: timezone.trim(),
      });
      onSaved(me);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not save your profile.');
      setSaving(false);
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-3 border-t border-hairline-soft pt-4">
      <TextField
        label="Your name"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
      />

      <label className="text-[13px] text-ink-muted">
        Date of birth
        <input
          type="date"
          value={dob}
          onChange={(e) => setDob(e.target.value)}
          className={`mt-1 ${fieldClass}`}
        />
      </label>

      <div className="flex gap-2">
        {(['female', 'male'] as Sex[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSex(s)}
            className={`flex-1 rounded-field py-2.5 text-[15px] capitalize ${
              sex === s
                ? 'border-[1.5px] border-accent font-semibold text-ink'
                : 'border border-hairline text-ink-quiet'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <label className="flex-1 text-[13px] text-ink-muted">
          Height (cm)
          <input
            inputMode="numeric"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            className={`mt-1 ${fieldClass}`}
          />
        </label>
        <label className="flex-1 text-[13px] text-ink-muted">
          Weight (kg)
          <input
            inputMode="numeric"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className={`mt-1 ${fieldClass}`}
          />
        </label>
      </div>

      <label className="text-[13px] text-ink-muted">
        Activity level
        <select
          value={activity}
          onChange={(e) => setActivity(e.target.value as typeof activity)}
          className={`mt-1 ${fieldClass}`}
        >
          {ACTIVITY_LEVELS.map((l) => (
            <option key={l.level} value={l.level}>
              {l.label}
            </option>
          ))}
        </select>
      </label>

      <TextField label="Timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} />

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <div className="flex items-center gap-4 pt-1">
        <button
          type="button"
          onClick={save}
          disabled={saving || !valid}
          className="text-[15px] font-semibold text-accent disabled:text-ink-faint"
        >
          {saving ? 'Saving…' : 'Save profile'}
        </button>
        <button type="button" onClick={onCancel} className="text-[15px] text-ink-quiet">
          Cancel
        </button>
      </div>
    </div>
  );
}
