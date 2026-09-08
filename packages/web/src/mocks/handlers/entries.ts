import { http, HttpResponse, delay, type PathParams } from 'msw';
import type {
  ApiError,
  DayEntries,
  Entry,
  EntryItem,
  ResolvedItem,
  SaveEntryBody,
  Slot,
  Suggestion,
  UpdateEntryBody,
} from '@platewise/shared';
import { db } from '../db';
import { currentUser } from '../session';

// `POST /entries/parse` is served by the real API (B2/B3); see backend-stubs.ts
// for the Phase 1 test double.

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
