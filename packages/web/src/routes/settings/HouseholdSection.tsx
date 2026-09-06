import { useCallback, useEffect, useState } from 'react';
import type { HouseholdInvite, HouseholdResponse } from '@platewise/shared';
import { TextField } from '../../components/TextField';
import { ApiClientError } from '../../lib/api';
import {
  acceptInvite,
  createHousehold,
  declineInvite,
  getHousehold,
  getInvites,
  leaveHousehold,
  removeMember,
  renameHousehold,
  revokeInvite,
  sendInvite,
} from '../../lib/household';
import { formatDob } from '../../lib/format';
import { isEmail } from '../../lib/validation';
import { useSession } from '../../session/session';

function TextButton({
  children,
  onClick,
  tone = 'accent',
  disabled,
}: {
  children: string;
  onClick: () => void;
  tone?: 'accent' | 'quiet' | 'destructive';
  disabled?: boolean;
}) {
  const color =
    tone === 'destructive'
      ? 'text-destructive'
      : tone === 'quiet'
        ? 'text-ink-quiet'
        : 'text-accent';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-[36px] py-1 text-[14px] ${color} disabled:text-ink-faint`}
    >
      {children}
    </button>
  );
}

export function HouseholdSection() {
  const { refresh } = useSession();
  const [household, setHousehold] = useState<HouseholdResponse | null>(null);
  const [outgoing, setOutgoing] = useState<HouseholdInvite[]>([]);
  const [incoming, setIncoming] = useState<HouseholdInvite[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');

  const load = useCallback(async () => {
    try {
      const [h, inv] = await Promise.all([getHousehold(), getInvites()]);
      setHousehold(h);
      setOutgoing(inv.outgoing);
      setIncoming(inv.incoming);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not load household.');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setConfirm(null);
      await load();
      await refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) {
    return <p className="mt-2 text-[14px] text-ink-muted">Loading…</p>;
  }

  const isOwner = household?.role === 'owner';
  const ownerId = household?.household.owner_user_id;

  return (
    <div className="mt-2 border-t border-hairline-soft pt-3">
      {error && <p className="mb-3 text-[13px] text-danger">{error}</p>}

      {/* Invitations addressed to this account */}
      {incoming.map((inv) => (
        <div key={inv.id} className="border-b border-hairline-soft py-3.5">
          <p className="text-[15px] text-ink">
            You&rsquo;ve been invited to <span className="font-semibold">{inv.household_name}</span>
            .
          </p>
          {confirm === `accept-${inv.id}` ? (
            <div className="mt-2 flex items-center gap-4">
              <span className="text-[13px] text-ink-quiet">
                Leave your current household to join?
              </span>
              <TextButton onClick={() => run(() => acceptInvite(inv.id, true))} disabled={busy}>
                Leave &amp; join
              </TextButton>
              <TextButton tone="quiet" onClick={() => setConfirm(null)}>
                Cancel
              </TextButton>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-4">
              <TextButton
                onClick={() =>
                  household ? setConfirm(`accept-${inv.id}`) : run(() => acceptInvite(inv.id))
                }
                disabled={busy}
              >
                Accept
              </TextButton>
              <TextButton
                tone="quiet"
                onClick={() => run(() => declineInvite(inv.id))}
                disabled={busy}
              >
                Decline
              </TextButton>
            </div>
          )}
        </div>
      ))}

      {/* No household */}
      {!household && (
        <div className="py-2">
          <p className="text-[15px] leading-[1.5] text-ink-quiet">
            You&rsquo;re not in a household yet. Create one to see meals other members log as
            suggestions.
          </p>
          <div className="mt-3">
            <TextField
              label="Household name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <button
              type="button"
              onClick={() => run(() => createHousehold(newName.trim()))}
              disabled={busy || !newName.trim()}
              className="mt-3 flex h-[48px] w-full items-center justify-center rounded-field bg-accent text-[16px] font-semibold text-page disabled:bg-disabled disabled:text-ink-faint"
            >
              Create household
            </button>
          </div>
        </div>
      )}

      {/* In a household */}
      {household && (
        <div className="py-1">
          <div className="flex items-center justify-between border-b border-hairline-soft py-3.5">
            {editingName ? (
              <div className="flex-1">
                <TextField
                  label="Household name"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                />
                <div className="mt-2 flex gap-4">
                  <TextButton
                    onClick={() => run(() => renameHousehold(nameDraft.trim()))}
                    disabled={busy || !nameDraft.trim()}
                  >
                    Save
                  </TextButton>
                  <TextButton tone="quiet" onClick={() => setEditingName(false)}>
                    Cancel
                  </TextButton>
                </div>
              </div>
            ) : (
              <>
                <span className="text-[16px] text-ink">{household.household.name}</span>
                {isOwner && (
                  <TextButton
                    onClick={() => {
                      setNameDraft(household.household.name);
                      setEditingName(true);
                    }}
                  >
                    Rename
                  </TextButton>
                )}
              </>
            )}
          </div>

          {household.members.map((m) => (
            <div
              key={m.user_id}
              className="flex items-center justify-between border-b border-hairline-soft py-3"
            >
              <div>
                <div className="text-[15px] text-ink">
                  {m.display_name}
                  {m.user_id === ownerId && (
                    <span className="ml-2 text-[12px] text-ink-muted">owner</span>
                  )}
                </div>
                <div className="text-[12px] text-ink-muted">joined {formatDob(m.joined_at)}</div>
              </div>
              {isOwner &&
                m.user_id !== ownerId &&
                (confirm === `remove-${m.user_id}` ? (
                  <div className="flex items-center gap-3">
                    <TextButton
                      tone="destructive"
                      onClick={() => run(() => removeMember(m.user_id))}
                      disabled={busy}
                    >
                      Remove
                    </TextButton>
                    <TextButton tone="quiet" onClick={() => setConfirm(null)}>
                      Cancel
                    </TextButton>
                  </div>
                ) : (
                  <TextButton tone="quiet" onClick={() => setConfirm(`remove-${m.user_id}`)}>
                    Remove
                  </TextButton>
                ))}
            </div>
          ))}

          {/* Owner: invite + pending */}
          {isOwner && (
            <div className="border-b border-hairline-soft py-3.5">
              <p className="text-[12px] tracking-[0.1em] text-ink-muted uppercase">
                Invite someone
              </p>
              <div className="mt-2">
                <TextField
                  label="Email address"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
                <div className="mt-2">
                  <TextButton
                    onClick={() =>
                      run(async () => {
                        await sendInvite(inviteEmail.trim());
                        setInviteEmail('');
                      })
                    }
                    disabled={busy || !isEmail(inviteEmail)}
                  >
                    Send invite
                  </TextButton>
                </div>
              </div>

              {outgoing.map((inv) => (
                <div key={inv.id} className="mt-3 flex items-center justify-between">
                  <span className="text-[14px] text-ink-quiet">{inv.email} · pending</span>
                  <TextButton
                    tone="quiet"
                    onClick={() => run(() => revokeInvite(inv.id))}
                    disabled={busy}
                  >
                    Revoke
                  </TextButton>
                </div>
              ))}
            </div>
          )}

          {/* Leave */}
          <div className="py-3.5">
            {confirm === 'leave' ? (
              <div className="flex items-center gap-4">
                <span className="text-[13px] text-ink-quiet">
                  {isOwner
                    ? 'Leave? Ownership passes to the next member.'
                    : 'Leave this household?'}
                </span>
                <TextButton tone="destructive" onClick={() => run(leaveHousehold)} disabled={busy}>
                  Leave
                </TextButton>
                <TextButton tone="quiet" onClick={() => setConfirm(null)}>
                  Cancel
                </TextButton>
              </div>
            ) : (
              <TextButton tone="destructive" onClick={() => setConfirm('leave')}>
                Leave household
              </TextButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
