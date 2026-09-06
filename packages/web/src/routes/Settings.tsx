import { useState } from 'react';
import { useNavigate } from 'react-router';
import { SettingRow } from '../components/SettingRow';
import { TextField } from '../components/TextField';
import { activityLabel } from '../lib/activity';
import { ApiClientError } from '../lib/api';
import { logout } from '../lib/auth';
import { formatDob } from '../lib/format';
import { updateProfile } from '../lib/profile';
import { useSession } from '../session/session';
import { HouseholdSection } from './settings/HouseholdSection';

function SectionLabel({ children }: { children: string }) {
  return <p className="mt-7 text-[12px] tracking-[0.1em] text-ink-muted uppercase">{children}</p>;
}

export function Settings() {
  const { state, set } = useSession();
  const navigate = useNavigate();

  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (state.status !== 'authed') return null;
  const p = state.profile;

  function startEdit() {
    setName(p.display_name);
    setSaveError(null);
    setEditingName(true);
  }

  async function saveName() {
    setSaving(true);
    setSaveError(null);
    try {
      set(await updateProfile({ display_name: name.trim() }));
      setEditingName(false);
    } catch (err) {
      setSaveError(err instanceof ApiClientError ? err.message : 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    await logout();
    set(null);
    navigate('/welcome');
  }

  return (
    <div className="pb-8">
      <h1 className="text-[27px] font-semibold tracking-[-0.02em] text-ink">Settings</h1>

      <SectionLabel>Profile</SectionLabel>
      <div className="mt-2 border-t border-hairline-soft">
        {editingName ? (
          <div className="border-b border-hairline-soft py-3.5">
            <TextField label="Your name" value={name} onChange={(e) => setName(e.target.value)} />
            {saveError && <p className="mt-1.5 text-[13px] text-danger">{saveError}</p>}
            <div className="mt-2 flex items-center gap-4">
              <button
                type="button"
                onClick={saveName}
                disabled={saving || !name.trim()}
                className="text-[15px] font-semibold text-accent disabled:text-ink-faint"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingName(false)}
                className="text-[15px] text-ink-quiet"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <SettingRow label="Name" value={p.display_name} onClick={startEdit} />
        )}
        <SettingRow
          label="Date of birth"
          value={<span className="font-mono">{formatDob(p.date_of_birth)}</span>}
        />
        <SettingRow label="Sex at birth" value={p.sex_at_birth === 'male' ? 'Male' : 'Female'} />
        <SettingRow label="Height" value={<span className="font-mono">{p.height_cm} cm</span>} />
        <SettingRow label="Weight" value={<span className="font-mono">{p.weight_kg} kg</span>} />
        <SettingRow label="Activity level" value={activityLabel(p.activity_level)} />
        <SettingRow label="Timezone" value={<span className="font-mono">{p.timezone}</span>} />
      </div>

      <SectionLabel>Household</SectionLabel>
      <HouseholdSection />

      <SectionLabel>Account</SectionLabel>
      <div className="mt-2 border-t border-hairline-soft">
        <SettingRow label="Email" value={p.email} />
        <SettingRow label="Sign out" onClick={signOut} />
      </div>
    </div>
  );
}
