import { http, HttpResponse, delay, type PathParams } from 'msw';
import type {
  ApiError,
  DayEntries,
  Entry,
  EntryItem,
  FoodGroup,
  NovaGroup,
  ParseRequest,
  ParseResponse,
  ResolvedItem,
  SaveEntryBody,
  Slot,
  Suggestion,
  UpdateEntryBody,
} from '@platewise/shared';
import { db } from '../db';
import { currentUser } from '../session';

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

const error = (status: number, code: string, message: string) =>
  HttpResponse.json<ApiError>({ error: { code, message } }, { status });

const unauthorized = () => error(401, 'unauthenticated', 'Sign in to continue.');
const notFound = () => error(404, 'not_found', 'Entry not found.');

const uid = () => crypto.randomUUID();
const today = () => new Date().toISOString().slice(0, 10);
const SUGGESTIONS_MAX = 6;
const entryKcal = (e: Entry) => e.items.reduce((sum, it) => sum + it.kcal, 0);
const mealLabel = (items: { name: string }[]) => items.map((i) => i.name).join(', ');

const toEntryItems = (items: ResolvedItem[]): EntryItem[] =>
  items.map((it) => ({ ...it, id: uid() }));

const stripItem = (it: EntryItem): ResolvedItem => ({
  name: it.name,
  quantity: it.quantity,
  unit: it.unit,
  kcal: it.kcal,
  protein_g: it.protein_g,
  carbs_g: it.carbs_g,
  fat_g: it.fat_g,
  nova_group: it.nova_group,
  nova_source: it.nova_source,
  food_group: it.food_group,
  assumed_quantity: it.assumed_quantity,
  estimated: it.estimated,
  confidence: it.confidence,
});

export const entriesHandlers = [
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
        // No fixture matched — one LLM-estimated item named after the text.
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

  http.post<PathParams, SaveEntryBody, Entry | ApiError>('/api/entries', async ({ request }) => {
    const user = currentUser();
    if (!user) return unauthorized();
    const body = await request.json();
    await delay(400);
    const now = new Date().toISOString();
    const entry: Entry = {
      id: uid(),
      user_id: user.profile.id,
      date: body.date,
      slot: body.slot,
      logged_at: body.logged_at,
      source: body.source,
      ...(body.copied_from_entry_id ? { copied_from_entry_id: body.copied_from_entry_id } : {}),
      items: toEntryItems(body.items),
      created_at: now,
      updated_at: now,
    };
    db.createEntry(entry);
    return HttpResponse.json<Entry>(entry, { status: 201 });
  }),

  http.get<PathParams, never, DayEntries | ApiError>('/api/entries', ({ request }) => {
    const user = currentUser();
    if (!user) return unauthorized();
    const date = new URL(request.url).searchParams.get('date') ?? today();
    const entries = db.entriesFor(user.profile.id, date);
    return HttpResponse.json<DayEntries>({
      date,
      entries,
      total_kcal: entries.reduce((sum, e) => sum + entryKcal(e), 0),
    });
  }),

  http.get<PathParams, never, Suggestion[] | ApiError>(
    '/api/entries/suggestions',
    ({ request }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const slot = new URL(request.url).searchParams.get('slot') as Slot | null;
      const pool = db.userEntries(user.profile.id).filter((e) => (slot ? e.slot === slot : true));

      const byLabel = new Map<string, { entry: Entry; count: number }>();
      for (const entry of pool) {
        const key = `${entry.slot}::${mealLabel(entry.items).toLowerCase()}`;
        const hit = byLabel.get(key);
        if (hit) hit.count += 1;
        else byLabel.set(key, { entry, count: 1 });
      }

      // Rank by frequency, then recency; a meal logged in the last 3 days gets a
      // small nudge so a fresh favourite can lead an older frequent one.
      const now = Date.now();
      const rank = (r: { entry: Entry; count: number }) =>
        r.count + (now - Date.parse(r.entry.logged_at) < 3 * 86_400_000 ? 0.5 : 0);

      const own: Suggestion[] = [...byLabel.values()]
        .sort((a, b) => rank(b) - rank(a) || b.entry.logged_at.localeCompare(a.entry.logged_at))
        .slice(0, SUGGESTIONS_MAX)
        .map(({ entry, count }) => ({
          source_entry_id: entry.id,
          slot: entry.slot,
          label: mealLabel(entry.items),
          items: entry.items.map(stripItem),
          total_kcal: entryKcal(entry),
          count,
        }));

      // Meals other household members logged recently — the only cross-member
      // data shared: an item list + who/when, never their totals or index.
      const HOUSEHOLD_LOOKBACK_DAYS = 14;
      const cutoff = now - HOUSEHOLD_LOOKBACK_DAYS * 86_400_000;
      const household = db.householdOf(user.profile.id);
      const ownLabels = new Set(own.map((s) => s.label.toLowerCase()));
      const householdSuggestions: Suggestion[] = [];
      if (household) {
        for (const memberId of household.members.map((m) => m.user_id)) {
          if (memberId === user.profile.id) continue;
          const name = db.userById(memberId)?.profile.display_name ?? 'Member';
          for (const entry of db.userEntries(memberId)) {
            if (slot && entry.slot !== slot) continue;
            if (Date.parse(entry.logged_at) < cutoff) continue;
            const label = mealLabel(entry.items);
            if (ownLabels.has(label.toLowerCase())) continue;
            if (householdSuggestions.some((s) => s.source_entry_id === entry.id)) continue;
            householdSuggestions.push({
              source_entry_id: entry.id,
              slot: entry.slot,
              label,
              items: entry.items.map(stripItem),
              total_kcal: entryKcal(entry),
              count: 1,
              logged_by: name,
              logged_at: entry.logged_at,
            });
          }
        }
      }
      householdSuggestions.sort((a, b) => (b.logged_at ?? '').localeCompare(a.logged_at ?? ''));

      return HttpResponse.json<Suggestion[]>([...own, ...householdSuggestions.slice(0, 4)]);
    },
  ),

  http.patch<PathParams, UpdateEntryBody, Entry | ApiError>(
    '/api/entries/:id',
    async ({ request, params }) => {
      const user = currentUser();
      if (!user) return unauthorized();
      const existing = db.entries.get(String(params.id));
      if (!existing || existing.user_id !== user.profile.id) return notFound();
      const patch = await request.json();
      await delay(300);
      const updated: Entry = {
        ...existing,
        ...(patch.slot ? { slot: patch.slot } : {}),
        ...(patch.date ? { date: patch.date } : {}),
        ...(patch.logged_at ? { logged_at: patch.logged_at } : {}),
        ...(patch.items ? { items: toEntryItems(patch.items) } : {}),
        updated_at: new Date().toISOString(),
      };
      db.entries.set(updated.id, updated);
      return HttpResponse.json<Entry>(updated);
    },
  ),

  http.delete<PathParams, never, ApiError | undefined>('/api/entries/:id', ({ params }) => {
    const user = currentUser();
    if (!user) return unauthorized();
    const existing = db.entries.get(String(params.id));
    if (!existing || existing.user_id !== user.profile.id) return notFound();
    db.entries.delete(existing.id);
    return new HttpResponse(null, { status: 204 });
  }),
];
