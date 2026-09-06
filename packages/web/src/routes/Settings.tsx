import { useState } from 'react';
import { useNavigate } from 'react-router';
import { SettingRow } from '../components/SettingRow';
import { activityLabel } from '../lib/activity';
import { logout } from '../lib/auth';
import { formatDob, formatKcal } from '../lib/format';
import { deleteAccount } from '../lib/profile';
import { formatHeight, formatWeight, useUnits } from '../lib/units';
import { ApiClientError } from '../lib/api';
import { useSession } from '../session/session';
import { HouseholdSection } from './settings/HouseholdSection';
import { ProfileForm } from './settings/ProfileForm';

function SectionLabel({ children }: { children: string }) {
  return <p className="mt-7 text-[12px] tracking-[0.1em] text-ink-muted uppercase">{children}</p>;
}

export function Settings() {
  const { state, set } = useSession();
  const navigate = useNavigate();
  const { units, setUnits } = useUnits();

  const [editingProfile, setEditingProfile] = useState(false);
  const [kcalNote, setKcalNote] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (state.status !== 'authed') return null;
  const p = state.profile;

  async function signOut() {
    await logout();
    set(null);
    navigate('/welcome');
  }

  async function removeAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      set(null);
      navigate('/welcome');
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : 'Could not delete the account.');
      setDeleting(false);
    }
  }

  return (
    <div className="pb-8">
      <h1 className="text-[27px] font-semibold tracking-[-0.02em] text-ink">Settings</h1>

      <div className="mt-7 flex items-center justify-between">
        <p className="text-[12px] tracking-[0.1em] text-ink-muted uppercase">Profile</p>
        {!editingProfile && (
          <button
            type="button"
            onClick={() => {
              setKcalNote(null);
              setEditingProfile(true);
            }}
            className="text-[14px] text-accent"
          >
            Edit
          </button>
        )}
      </div>

      {editingProfile ? (
        <ProfileForm
          profile={p}
          onCancel={() => setEditingProfile(false)}
          onSaved={(me) => {
            if (me.profile.maintenance_kcal !== p.maintenance_kcal) {
              setKcalNote(
                `Maintenance is now about ${formatKcal(me.profile.maintenance_kcal)} kcal.`,
              );
            }
            set(me);
            setEditingProfile(false);
          }}
        />
      ) : (
        <div className="mt-2 border-t border-hairline-soft">
          <SettingRow label="Name" value={p.display_name} />
          <SettingRow
            label="Date of birth"
            value={<span className="font-mono">{formatDob(p.date_of_birth)}</span>}
          />
          <SettingRow label="Sex at birth" value={p.sex_at_birth === 'male' ? 'Male' : 'Female'} />
          <SettingRow
            label="Height"
            value={<span className="font-mono">{formatHeight(p.height_cm, units)}</span>}
          />
          <SettingRow
            label="Weight"
            value={<span className="font-mono">{formatWeight(p.weight_kg, units)}</span>}
          />
          <SettingRow label="Activity level" value={activityLabel(p.activity_level)} />
          <SettingRow
            label="Maintenance"
            value={<span className="font-mono">{formatKcal(p.maintenance_kcal)} kcal</span>}
          />
          <SettingRow label="Timezone" value={<span className="font-mono">{p.timezone}</span>} />
        </div>
      )}
      {kcalNote && <p className="mt-2 text-[13px] text-ink-quiet">{kcalNote}</p>}

      <SectionLabel>Display</SectionLabel>
      <div className="mt-2 flex items-center justify-between border-t border-hairline-soft py-3.5">
        <span className="text-[16px] text-ink">Units</span>
        <div className="flex gap-1 rounded-field bg-raised p-1">
          {(['metric', 'imperial'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnits(u)}
              className={`rounded-[10px] px-3 py-1 text-[13px] capitalize ${
                units === u ? 'bg-page font-semibold text-ink' : 'text-ink-quiet'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      <SectionLabel>Household</SectionLabel>
      <HouseholdSection />

      <SectionLabel>Account</SectionLabel>
      <div className="mt-2 border-t border-hairline-soft">
        <SettingRow label="Email" value={p.email} />
        <SettingRow label="Reset password" onClick={() => navigate('/reset')} />
        <SettingRow label="Sign out" onClick={signOut} />
      </div>

      <div className="mt-6">
        {confirmingDelete ? (
          <div className="rounded-field bg-raised p-3">
            <p className="text-[14px] leading-[1.5] text-ink">
              Delete your account and all your entries? This can&rsquo;t be undone.
            </p>
            {deleteError && <p className="mt-2 text-[13px] text-danger">{deleteError}</p>}
            <div className="mt-3 flex items-center gap-4">
              <button
                type="button"
                onClick={removeAccount}
                disabled={deleting}
                className="text-[14px] font-semibold text-destructive disabled:text-ink-faint"
              >
                {deleting ? 'Deleting…' : 'Delete account'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="text-[14px] text-ink-quiet"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="text-[14px] text-destructive"
          >
            Delete account and data
          </button>
        )}
      </div>
    </div>
  );
}
