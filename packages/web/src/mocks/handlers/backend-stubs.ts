import { http, HttpResponse, type PathParams } from 'msw';
import type {
  ActivityLevel,
  ApiError,
  LoginBody,
  MeResponse,
  Profile,
  SignupBody,
  UpdateProfileBody,
} from '@platewise/shared';
import { db } from '../db';
import { clearSessionCookie, currentUser, readSessionCookie, setSessionCookie } from '../session';

/**
 * Endpoints that Phase 2 has cut over to the real API (`/auth/*`, `GET`/`PATCH /me`).
 * They are gone from the dev/browser handler set — the app talks to Fastify there.
 * These stand-ins exist only so the Phase 1 frontend tests still have a fake
 * backend to sign into; `src/test/setup.ts` is the only consumer.
 */

const noContent = () => new HttpResponse(null, { status: 204 });

const error = (status: number, code: string, message: string) =>
  HttpResponse.json<ApiError>({ error: { code, message } }, { status });

const unauthorized = () => error(401, 'unauthenticated', 'Sign in to continue.');

const ACTIVITY: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

function placeholderMaintenance(p: Profile): number {
  if (!p.weight_kg || !p.height_cm) return 0;
  const bmr = 10 * p.weight_kg + 6.25 * p.height_cm - 200;
  return Math.round((bmr * ACTIVITY[p.activity_level]) / 10) * 10;
}

function onboardingComplete(p: Profile): boolean {
  return Boolean(p.display_name && p.date_of_birth && p.height_cm > 0 && p.weight_kg > 0);
}

export const backendStubHandlers = [
  http.post('/api/auth/signup', async ({ request }) => {
    const { email, password } = (await request.json()) as SignupBody;
    if (db.findUser(email)) {
      return error(409, 'email_taken', 'An account with that email already exists.');
    }
    const user = db.createUser(email, password);
    setSessionCookie(db.createSession(user.profile.id));
    return new HttpResponse(null, { status: 201 });
  }),

  http.post('/api/auth/login', async ({ request }) => {
    const { email, password } = (await request.json()) as LoginBody;
    const user = db.findUser(email);
    if (!user || user.password !== password) {
      return error(401, 'invalid_credentials', 'Email or password is incorrect.');
    }
    setSessionCookie(db.createSession(user.profile.id));
    return noContent();
  }),

  http.post('/api/auth/logout', () => {
    const sid = readSessionCookie();
    if (sid) db.deleteSession(sid);
    clearSessionCookie();
    return noContent();
  }),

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
];
