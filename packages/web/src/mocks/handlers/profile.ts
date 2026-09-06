import { http, HttpResponse, type PathParams } from 'msw';
import type {
  ActivityLevel,
  ApiError,
  MeResponse,
  Profile,
  UpdateProfileBody,
} from '@platewise/shared';
import { db } from '../db';
import { clearSessionCookie, currentUser, readSessionCookie } from '../session';

const unauthorized = () =>
  HttpResponse.json<ApiError>(
    { error: { code: 'unauthenticated', message: 'Sign in to continue.' } },
    { status: 401 },
  );

const ACTIVITY: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

function placeholderMaintenance(p: Profile): number {
  if (!p.weight_kg || !p.height_cm) return 0;
  const bmr = 10 * p.weight_kg + 6.25 * p.height_cm - 200; // mock; real Mifflin–St Jeor is B1
  return Math.round((bmr * ACTIVITY[p.activity_level]) / 10) * 10;
}

function onboardingComplete(p: Profile): boolean {
  return Boolean(p.display_name && p.date_of_birth && p.height_cm > 0 && p.weight_kg > 0);
}

export const profileHandlers = [
  http.get<PathParams, never, MeResponse | ApiError>('/api/me', () => {
    const user = currentUser();
    if (!user) return unauthorized();
    return HttpResponse.json<MeResponse>({ profile: user.profile, household: user.household });
  }),

  http.patch<PathParams, UpdateProfileBody, MeResponse | ApiError>(
    '/api/me',
    async ({ request }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const patch = await request.json();
      const profile: Profile = { ...user.profile, ...patch };
      profile.maintenance_kcal = placeholderMaintenance(profile);
      profile.onboarding_complete = onboardingComplete(profile);
      user.profile = profile;
      return HttpResponse.json<MeResponse>({ profile, household: user.household });
    },
  ),

  http.delete<PathParams, never, ApiError | undefined>('/api/me', () => {
    const user = currentUser();
    if (!user) return unauthorized();
    const userId = user.profile.id;

    for (const [key, u] of db.users) if (u.profile.id === userId) db.users.delete(key);
    for (const [sid, uid] of db.sessions) if (uid === userId) db.sessions.delete(sid);
    for (const [id, entry] of db.entries) if (entry.user_id === userId) db.entries.delete(id);
    for (const h of db.households.values()) {
      const before = h.members.length;
      h.members = h.members.filter((m) => m.user_id !== userId);
      if (h.members.length === 0) db.households.delete(h.id);
      else if (before !== h.members.length && h.owner_user_id === userId) {
        const oldest = [...h.members].sort((a, b) => a.joined_at.localeCompare(b.joined_at))[0];
        if (oldest) h.owner_user_id = oldest.user_id;
      }
    }

    const sid = readSessionCookie();
    if (sid) db.sessions.delete(sid);
    clearSessionCookie();
    return new HttpResponse(null, { status: 204 });
  }),
];
