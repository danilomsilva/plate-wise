import { http, HttpResponse, delay, type PathParams } from 'msw';
import type {
  ActivityLevel,
  ApiError,
  FoodGroup,
  LoginBody,
  MeResponse,
  NovaGroup,
  ParseRequest,
  ParseResponse,
  Profile,
  ResolvedItem,
  SignupBody,
  UpdateProfileBody,
} from '@platewise/shared';
import { db } from '../db';
import { clearSessionCookie, currentUser, readSessionCookie, setSessionCookie } from '../session';

/**
 * Endpoints that Phase 2 has cut over to the real API (`/auth/*`, `GET`/`PATCH /me`,
 * `POST /entries/parse`). They are gone from the dev/browser handler set — the
 * app talks to Fastify there. These stand-ins exist only so the Phase 1 frontend
 * tests still have a fake backend; `src/test/setup.ts` is the only consumer.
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

interface Fixture {
  keywords: string[];
  name: string;
  quantity: number;
  unit: 'g' | 'ml';
  kcal_per_100: number;
  protein_per_100: number;
  carbs_per_100: number;
  fat_per_100: number;
  nova_group: NovaGroup;
  food_group: FoodGroup;
}

// Rough per-100g values — a mock nutrition table.
const FIXTURES: Fixture[] = [
  {
    keywords: ['chicken'],
    name: 'Grilled chicken breast',
    quantity: 150,
    unit: 'g',
    kcal_per_100: 165,
    protein_per_100: 31,
    carbs_per_100: 0,
    fat_per_100: 3.6,
    nova_group: 1,
    food_group: 'meat',
  },
  {
    keywords: ['rice'],
    name: 'White rice, cooked',
    quantity: 180,
    unit: 'g',
    kcal_per_100: 130,
    protein_per_100: 2.7,
    carbs_per_100: 28,
    fat_per_100: 0.3,
    nova_group: 1,
    food_group: 'grains',
  },
  {
    keywords: ['salad', 'leaf', 'leaves', 'greens'],
    name: 'Mixed leaf salad',
    quantity: 80,
    unit: 'g',
    kcal_per_100: 17,
    protein_per_100: 1.4,
    carbs_per_100: 2.9,
    fat_per_100: 0.2,
    nova_group: 1,
    food_group: 'vegetables',
  },
  {
    keywords: ['olive oil', 'olive'],
    name: 'Olive oil',
    quantity: 14,
    unit: 'ml',
    kcal_per_100: 884,
    protein_per_100: 0,
    carbs_per_100: 0,
    fat_per_100: 100,
    nova_group: 2,
    food_group: 'fats',
  },
  {
    keywords: ['egg'],
    name: 'Egg, cooked',
    quantity: 100,
    unit: 'g',
    kcal_per_100: 155,
    protein_per_100: 13,
    carbs_per_100: 1.1,
    fat_per_100: 11,
    nova_group: 1,
    food_group: 'other',
  },
  {
    keywords: ['banana'],
    name: 'Banana',
    quantity: 118,
    unit: 'g',
    kcal_per_100: 89,
    protein_per_100: 1.1,
    carbs_per_100: 23,
    fat_per_100: 0.3,
    nova_group: 1,
    food_group: 'fruit',
  },
  {
    keywords: ['apple'],
    name: 'Apple',
    quantity: 150,
    unit: 'g',
    kcal_per_100: 52,
    protein_per_100: 0.3,
    carbs_per_100: 14,
    fat_per_100: 0.2,
    nova_group: 1,
    food_group: 'fruit',
  },
  {
    keywords: ['porridge', 'oats', 'oatmeal'],
    name: 'Porridge with milk',
    quantity: 250,
    unit: 'g',
    kcal_per_100: 90,
    protein_per_100: 3.5,
    carbs_per_100: 14,
    fat_per_100: 2,
    nova_group: 1,
    food_group: 'grains',
  },
  {
    keywords: ['bread', 'toast', 'sandwich'],
    name: 'Bread',
    quantity: 60,
    unit: 'g',
    kcal_per_100: 265,
    protein_per_100: 9,
    carbs_per_100: 49,
    fat_per_100: 3.2,
    nova_group: 3,
    food_group: 'grains',
  },
  {
    keywords: ['pasta', 'spaghetti'],
    name: 'Pasta, cooked',
    quantity: 200,
    unit: 'g',
    kcal_per_100: 158,
    protein_per_100: 5.8,
    carbs_per_100: 31,
    fat_per_100: 0.9,
    nova_group: 1,
    food_group: 'grains',
  },
  {
    keywords: ['bean', 'beans', 'feijão', 'feijao'],
    name: 'Black beans, cooked',
    quantity: 200,
    unit: 'g',
    kcal_per_100: 132,
    protein_per_100: 8.9,
    carbs_per_100: 24,
    fat_per_100: 0.5,
    nova_group: 1,
    food_group: 'legumes',
  },
  {
    keywords: ['potato', 'potatoes'],
    name: 'Potatoes, boiled',
    quantity: 180,
    unit: 'g',
    kcal_per_100: 87,
    protein_per_100: 1.9,
    carbs_per_100: 20,
    fat_per_100: 0.1,
    nova_group: 1,
    food_group: 'vegetables',
  },
  {
    keywords: ['broccoli'],
    name: 'Broccoli',
    quantity: 90,
    unit: 'g',
    kcal_per_100: 34,
    protein_per_100: 2.8,
    carbs_per_100: 7,
    fat_per_100: 0.4,
    nova_group: 1,
    food_group: 'vegetables',
  },
  {
    keywords: ['salmon'],
    name: 'Salmon, cooked',
    quantity: 130,
    unit: 'g',
    kcal_per_100: 208,
    protein_per_100: 20,
    carbs_per_100: 0,
    fat_per_100: 13,
    nova_group: 1,
    food_group: 'fish',
  },
  {
    keywords: ['milk'],
    name: 'Milk, semi-skimmed',
    quantity: 200,
    unit: 'ml',
    kcal_per_100: 47,
    protein_per_100: 3.4,
    carbs_per_100: 4.8,
    fat_per_100: 1.7,
    nova_group: 1,
    food_group: 'dairy',
  },
];

const round5 = (n: number) => Math.round(n / 5) * 5;

function toItem(f: Fixture, stated: boolean): ResolvedItem {
  const q = f.quantity;
  return {
    name: f.name,
    quantity: q,
    unit: f.unit,
    kcal: round5((q * f.kcal_per_100) / 100),
    protein_g: Math.round((q * f.protein_per_100) / 100),
    carbs_g: Math.round((q * f.carbs_per_100) / 100),
    fat_g: Math.round((q * f.fat_per_100) / 100),
    nova_group: f.nova_group,
    nova_source: 'database',
    food_group: f.food_group,
    assumed_quantity: !stated,
    estimated: false,
    confidence: 0.85,
  };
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

  http.post<PathParams, ParseRequest, ParseResponse | ApiError>(
    '/api/entries/parse',
    async ({ request }) => {
      const { text } = await request.json();
      await delay(900);

      const lower = text.toLowerCase().trim();
      if (lower.includes('fail') || lower.includes('offline')) {
        return error(502, 'parse_failed', "Couldn't read the meal — no connection to the service.");
      }
      if (lower.length < 4 || lower === 'food' || lower === 'stuff' || lower === 'meal') {
        return HttpResponse.json<ParseResponse>({ items: [] });
      }

      const stated = /\d/.test(text);
      const items: ResolvedItem[] = FIXTURES.filter((f) =>
        f.keywords.some((k) => lower.includes(k)),
      ).map((f) => toItem(f, stated));

      if (items.length === 0) {
        items.push({
          name: text.trim().slice(0, 40),
          quantity: 100,
          unit: 'g',
          kcal: 180,
          protein_g: 5,
          carbs_g: 20,
          fat_g: 8,
          nova_group: 3,
          nova_source: 'llm',
          food_group: 'other',
          assumed_quantity: true,
          estimated: true,
          confidence: 0.4,
        });
      }

      return HttpResponse.json<ParseResponse>({ items });
    },
  ),
];
