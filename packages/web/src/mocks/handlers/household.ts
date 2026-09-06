import { http, HttpResponse, type PathParams } from 'msw';
import type {
  AcceptInviteBody,
  ApiError,
  CreateHouseholdBody,
  HouseholdInvite,
  HouseholdInvitesResponse,
  HouseholdMember,
  HouseholdResponse,
  InviteBody,
  RenameHouseholdBody,
} from '@platewise/shared';
import { db, type MockHousehold } from '../db';
import { currentUser } from '../session';

const HOUSEHOLD_MAX_MEMBERS = 6;
const uid = () => crypto.randomUUID();

const err = (status: number, code: string, message: string) =>
  HttpResponse.json<ApiError>({ error: { code, message } }, { status });
const unauthorized = () => err(401, 'unauthenticated', 'Sign in to continue.');

function membersOf(h: MockHousehold): HouseholdMember[] {
  return h.members
    .map((m) => ({
      user_id: m.user_id,
      display_name: db.userById(m.user_id)?.profile.display_name ?? 'Member',
      joined_at: m.joined_at,
    }))
    .sort((a, b) => a.joined_at.localeCompare(b.joined_at));
}

function toResponse(h: MockHousehold, userId: string): HouseholdResponse {
  return {
    household: { id: h.id, name: h.name, owner_user_id: h.owner_user_id },
    members: membersOf(h),
    role: h.owner_user_id === userId ? 'owner' : 'member',
  };
}

function syncSummary(userId: string): void {
  const u = db.userById(userId);
  if (!u) return;
  const h = db.householdOf(userId);
  u.household = h
    ? { id: h.id, name: h.name, role: h.owner_user_id === userId ? 'owner' : 'member' }
    : null;
}

/** Remove a member; hand ownership to the oldest remaining member, or delete
 *  the household if it is now empty. */
function detach(h: MockHousehold, userId: string): void {
  h.members = h.members.filter((m) => m.user_id !== userId);
  if (h.members.length === 0) {
    db.households.delete(h.id);
    return;
  }
  if (h.owner_user_id === userId) {
    const oldest = [...h.members].sort((a, b) => a.joined_at.localeCompare(b.joined_at))[0];
    if (oldest) h.owner_user_id = oldest.user_id;
  }
}

export const householdHandlers = [
  http.get<PathParams, never, HouseholdResponse | null | ApiError>('/api/household', () => {
    const user = currentUser();
    if (!user) return unauthorized();
    const h = db.householdOf(user.profile.id);
    return HttpResponse.json<HouseholdResponse | null>(h ? toResponse(h, user.profile.id) : null);
  }),

  http.post<PathParams, CreateHouseholdBody, HouseholdResponse | ApiError>(
    '/api/household',
    async ({ request }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      if (db.householdOf(user.profile.id)) {
        return err(409, 'already_in_household', 'You are already in a household.');
      }
      const { name } = await request.json();
      const h: MockHousehold = {
        id: uid(),
        name: name.trim() || 'Household',
        owner_user_id: user.profile.id,
        members: [{ user_id: user.profile.id, joined_at: new Date().toISOString() }],
      };
      db.households.set(h.id, h);
      syncSummary(user.profile.id);
      return HttpResponse.json<HouseholdResponse>(toResponse(h, user.profile.id), { status: 201 });
    },
  ),

  http.patch<PathParams, RenameHouseholdBody, HouseholdResponse | ApiError>(
    '/api/household',
    async ({ request }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const h = db.householdOf(user.profile.id);
      if (!h) return err(404, 'no_household', 'You are not in a household.');
      if (h.owner_user_id !== user.profile.id) {
        return err(403, 'not_owner', 'Only the owner can rename the household.');
      }
      const { name } = await request.json();
      h.name = name.trim() || h.name;
      h.members.forEach((m) => syncSummary(m.user_id));
      return HttpResponse.json<HouseholdResponse>(toResponse(h, user.profile.id));
    },
  ),

  http.post<PathParams, InviteBody, HouseholdInvite | ApiError>(
    '/api/household/invites',
    async ({ request }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const h = db.householdOf(user.profile.id);
      if (!h) return err(404, 'no_household', 'You are not in a household.');
      if (h.owner_user_id !== user.profile.id) {
        return err(403, 'not_owner', 'Only the owner can invite people.');
      }
      if (h.members.length >= HOUSEHOLD_MAX_MEMBERS) {
        return err(409, 'household_full', 'This household is full.');
      }
      const { email } = await request.json();
      const invite: HouseholdInvite = {
        id: uid(),
        email: email.trim().toLowerCase(),
        household_id: h.id,
        household_name: h.name,
        status: 'pending',
        created_at: new Date().toISOString(),
      };
      db.invites.set(invite.id, invite);
      return HttpResponse.json<HouseholdInvite>(invite, { status: 201 });
    },
  ),

  http.get<PathParams, never, HouseholdInvitesResponse | ApiError>('/api/household/invites', () => {
    const user = currentUser();
    if (!user) return unauthorized();
    const h = db.householdOf(user.profile.id);
    const email = user.profile.email.toLowerCase();
    const all = [...db.invites.values()];
    return HttpResponse.json<HouseholdInvitesResponse>({
      outgoing:
        h && h.owner_user_id === user.profile.id
          ? all.filter((i) => i.household_id === h.id && i.status === 'pending')
          : [],
      incoming: all.filter((i) => i.email === email && i.status === 'pending'),
    });
  }),

  http.delete<PathParams, never, ApiError | undefined>(
    '/api/household/invites/:id',
    ({ params }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const invite = db.invites.get(String(params.id));
      if (!invite) return err(404, 'not_found', 'Invite not found.');
      const h = db.householdOf(user.profile.id);
      if (!h || h.id !== invite.household_id || h.owner_user_id !== user.profile.id) {
        return err(403, 'not_owner', 'Only the owner can revoke invites.');
      }
      invite.status = 'revoked';
      return new HttpResponse(null, { status: 204 });
    },
  ),

  http.post<PathParams, AcceptInviteBody, HouseholdResponse | ApiError>(
    '/api/household/invites/:id/accept',
    async ({ request, params }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const invite = db.invites.get(String(params.id));
      if (!invite || invite.status !== 'pending') return err(404, 'not_found', 'Invite not found.');
      if (invite.email !== user.profile.email.toLowerCase()) {
        return err(403, 'not_your_invite', 'This invite is for someone else.');
      }
      const target = db.households.get(invite.household_id);
      if (!target) return err(404, 'not_found', 'That household no longer exists.');

      const body = (await request.json().catch(() => ({}))) as AcceptInviteBody;
      const current = db.householdOf(user.profile.id);
      if (current && current.id !== target.id) {
        if (!body.leave_current) {
          return err(409, 'already_in_household', 'Leave your current household first.');
        }
        detach(current, user.profile.id);
      }
      if (!target.members.some((m) => m.user_id === user.profile.id)) {
        target.members.push({ user_id: user.profile.id, joined_at: new Date().toISOString() });
      }
      invite.status = 'accepted';
      syncSummary(user.profile.id);
      target.members.forEach((m) => syncSummary(m.user_id));
      return HttpResponse.json<HouseholdResponse>(toResponse(target, user.profile.id));
    },
  ),

  http.post<PathParams, never, ApiError | undefined>(
    '/api/household/invites/:id/decline',
    ({ params }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const invite = db.invites.get(String(params.id));
      if (!invite) return err(404, 'not_found', 'Invite not found.');
      if (invite.email !== user.profile.email.toLowerCase()) {
        return err(403, 'not_your_invite', 'This invite is for someone else.');
      }
      invite.status = 'declined';
      return new HttpResponse(null, { status: 204 });
    },
  ),

  http.post<PathParams, never, ApiError | undefined>('/api/household/leave', () => {
    const user = currentUser();
    if (!user) return unauthorized();
    const h = db.householdOf(user.profile.id);
    if (!h) return err(404, 'no_household', 'You are not in a household.');
    detach(h, user.profile.id);
    syncSummary(user.profile.id);
    h.members.forEach((m) => syncSummary(m.user_id));
    return new HttpResponse(null, { status: 204 });
  }),

  http.delete<PathParams, never, ApiError | undefined>(
    '/api/household/members/:userId',
    ({ params }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const h = db.householdOf(user.profile.id);
      if (!h) return err(404, 'no_household', 'You are not in a household.');
      if (h.owner_user_id !== user.profile.id) {
        return err(403, 'not_owner', 'Only the owner can remove members.');
      }
      const target = String(params.userId);
      if (target === user.profile.id) {
        return err(400, 'use_leave', 'Use “leave household” to remove yourself.');
      }
      detach(h, target);
      syncSummary(target);
      h.members.forEach((m) => syncSummary(m.user_id));
      return new HttpResponse(null, { status: 204 });
    },
  ),
];
