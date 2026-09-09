import { eq } from 'drizzle-orm';
import fp from 'fastify-plugin';
import type {
  DayEntries,
  Entry,
  EntryItem,
  ParseRequest,
  ParseResponse,
  ResolvedItem,
  SaveEntryBody,
  Slot,
  Suggestion,
  UpdateEntryBody,
} from '@platewise/shared';
import { config } from '../config/index.js';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import {
  createEntry,
  deleteEntry,
  findOwned,
  getDay,
  recentForSlot,
  updateEntry,
} from '../entries/repo.js';
import { displayNameOf, householdIdOf, memberIds } from '../household/repo.js';
import { PROMPT_VERSION } from '../llm/prompt.js';
import { requireAuth } from '../plugins/session.js';

const SLOT_ENUM = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
const SOURCE_ENUM = ['typed', 'repeat', 'household'] as const;
const YMD = '^\\d{4}-\\d{2}-\\d{2}$';
const ISO_DATETIME = '^\\d{4}-\\d{2}-\\d{2}T';

const resolvedItemSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'name',
    'quantity',
    'unit',
    'kcal',
    'protein_g',
    'carbs_g',
    'fat_g',
    'nova_group',
    'nova_source',
    'food_group',
    'assumed_quantity',
    'estimated',
    'confidence',
  ],
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 200 },
    quantity: { type: 'number', minimum: 0 },
    unit: { type: 'string', enum: ['g', 'ml'] },
    kcal: { type: 'number', minimum: 0 },
    protein_g: { type: 'number', minimum: 0 },
    carbs_g: { type: 'number', minimum: 0 },
    fat_g: { type: 'number', minimum: 0 },
    nova_group: { type: 'integer', enum: [1, 2, 3, 4] },
    nova_source: { type: 'string', enum: ['database', 'llm'] },
    food_group: { type: 'string' },
    assumed_quantity: { type: 'boolean' },
    estimated: { type: 'boolean' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
  },
} as const;

const notFound = () =>
  Object.assign(new Error('Entry not found.'), { statusCode: 404, code: 'not_found' });

/** Local calendar date of `iso` in `tz` (YYYY-MM-DD); falls back to `orElse`. */
function localDate(iso: string, tz: string | null, orElse: string): string {
  if (!tz) return orElse;
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return orElse;
  }
}

function shiftDate(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const resolvedFrom = (it: EntryItem): ResolvedItem => ({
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

const dayTotal = (list: Entry[]): number =>
  list.reduce((sum, e) => sum + e.items.reduce((s, i) => s + i.kcal, 0), 0);

async function timezoneOf(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ timezone: users.timezone })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.timezone ?? null;
}

/** `/entries/*` — extraction+resolution on parse, real persistence for the rest. */
export const entriesRoutes = fp(
  (app, _opts, done) => {
    app.post(
      '/entries/parse',
      {
        preHandler: requireAuth,
        config: {
          rateLimit: { max: config.auth.PARSE_RATE_PER_MINUTE, timeWindow: '1 minute' },
        },
        schema: {
          body: {
            type: 'object',
            additionalProperties: false,
            required: ['slot', 'text'],
            properties: {
              slot: { type: 'string', enum: SLOT_ENUM },
              text: { type: 'string', minLength: 1, maxLength: 2000 },
            },
          },
        },
      },
      async (request): Promise<ParseResponse> => {
        const { slot, text } = request.body as ParseRequest;
        const extracted = await app.llm.extract(text, slot);
        const items = await Promise.all(extracted.map((item) => app.nutrition.resolveItem(item)));
        return { items };
      },
    );

    app.post(
      '/entries',
      {
        preHandler: requireAuth,
        schema: {
          body: {
            type: 'object',
            additionalProperties: false,
            required: ['slot', 'date', 'logged_at', 'source', 'items'],
            properties: {
              slot: { type: 'string', enum: SLOT_ENUM },
              date: { type: 'string', pattern: YMD },
              logged_at: { type: 'string', pattern: ISO_DATETIME },
              source: { type: 'string', enum: SOURCE_ENUM },
              copied_from_entry_id: { type: 'string' },
              raw_text: { type: 'string', maxLength: 2000 },
              items: { type: 'array', items: resolvedItemSchema },
            },
          },
        },
      },
      async (request, reply): Promise<Entry> => {
        const body = request.body as SaveEntryBody;
        const userId = request.user!.id;
        const tz = await timezoneOf(userId);
        // Authoritative date: the local day of logged_at in the user's timezone.
        const date = localDate(body.logged_at, tz, body.date);

        const entry = await createEntry({
          userId,
          date,
          slot: body.slot,
          loggedAt: new Date(body.logged_at),
          source: body.source,
          copiedFromEntryId: body.copied_from_entry_id,
          rawText: body.raw_text,
          promptVersion: body.raw_text ? PROMPT_VERSION : undefined,
          items: body.items,
        });
        await app.recomputer.recomputeFrom(userId, entry.date);
        return reply.code(201).send(entry);
      },
    );

    app.get(
      '/entries',
      {
        preHandler: requireAuth,
        schema: {
          querystring: {
            type: 'object',
            properties: { date: { type: 'string', pattern: YMD } },
          },
        },
      },
      async (request): Promise<DayEntries> => {
        const userId = request.user!.id;
        const { date: qsDate } = request.query as { date?: string };
        const tz = await timezoneOf(userId);
        const date =
          qsDate ?? localDate(new Date().toISOString(), tz, new Date().toISOString().slice(0, 10));
        const list = await getDay(userId, date);
        return { date, entries: list, total_kcal: dayTotal(list) };
      },
    );

    app.get(
      '/entries/suggestions',
      {
        preHandler: requireAuth,
        schema: {
          querystring: {
            type: 'object',
            properties: { slot: { type: 'string', enum: SLOT_ENUM } },
          },
        },
      },
      async (request): Promise<Suggestion[]> => {
        const userId = request.user!.id;
        const { slot } = request.query as { slot?: Slot };
        if (!slot) return [];

        const tz = await timezoneOf(userId);
        const today = localDate(
          new Date().toISOString(),
          tz,
          new Date().toISOString().slice(0, 10),
        );
        const since = shiftDate(today, -config.households.SUGGESTIONS_RECENT_LOOKBACK_DAYS);
        const rows = await recentForSlot(userId, slot, since);

        const byLabel = new Map<string, { entry: Entry; count: number }>();
        for (const entry of rows) {
          const key = entry.items
            .map((i) => i.name)
            .join(', ')
            .toLowerCase();
          const hit = byLabel.get(key);
          if (hit) hit.count += 1;
          else byLabel.set(key, { entry, count: 1 });
        }

        const nowMs = Date.now();
        const rank = (r: { entry: Entry; count: number }) =>
          r.count + (nowMs - Date.parse(r.entry.logged_at) < 3 * 86_400_000 ? 0.5 : 0);
        const labelOf = (e: Entry) => e.items.map((i) => i.name).join(', ');

        const own: Suggestion[] = [...byLabel.values()]
          .sort((a, b) => rank(b) - rank(a) || b.entry.logged_at.localeCompare(a.entry.logged_at))
          .map(({ entry, count }) => ({
            source_entry_id: entry.id,
            slot: entry.slot,
            label: labelOf(entry),
            items: entry.items.map(resolvedFrom),
            total_kcal: entry.items.reduce((s, i) => s + i.kcal, 0),
            count,
          }));

        // Household members' recent meals for this slot — the only cross-member
        // surface: meal content + who logged it + when. Never their totals.
        const householdId = await householdIdOf(userId);
        const household: Suggestion[] = [];
        if (householdId) {
          const otherMembers = (await memberIds(householdId)).filter((id) => id !== userId);
          const ownLabels = new Set(own.map((s) => s.label.toLowerCase()));
          const seen = new Set<string>();
          const hhSince = shiftDate(today, -config.households.SUGGESTIONS_HOUSEHOLD_LOOKBACK_DAYS);
          for (const memberId of otherMembers) {
            const name = await displayNameOf(memberId);
            for (const entry of await recentForSlot(memberId, slot, hhSince)) {
              const label = labelOf(entry);
              if (ownLabels.has(label.toLowerCase()) || seen.has(entry.id)) continue;
              seen.add(entry.id);
              household.push({
                source_entry_id: entry.id,
                slot: entry.slot,
                label,
                items: entry.items.map(resolvedFrom),
                total_kcal: entry.items.reduce((s, i) => s + i.kcal, 0),
                count: 1,
                logged_by: name,
                logged_at: entry.logged_at,
              });
            }
          }
          household.sort((a, b) => (b.logged_at ?? '').localeCompare(a.logged_at ?? ''));
        }

        return [...own, ...household].slice(0, config.households.SUGGESTIONS_MAX);
      },
    );

    app.patch(
      '/entries/:id',
      {
        preHandler: requireAuth,
        schema: {
          body: {
            type: 'object',
            additionalProperties: false,
            properties: {
              slot: { type: 'string', enum: SLOT_ENUM },
              date: { type: 'string', pattern: YMD },
              logged_at: { type: 'string', pattern: ISO_DATETIME },
              items: { type: 'array', items: resolvedItemSchema },
            },
          },
        },
      },
      async (request): Promise<Entry> => {
        const { id } = request.params as { id: string };
        const body = request.body as UpdateEntryBody;
        const owned = await findOwned(request.user!.id, id);
        if (!owned) throw notFound();

        // A changed time re-derives the authoritative date the same way POST
        // does: the local day of logged_at in the user's timezone. An explicit
        // date with no time change is taken as given.
        const date = body.logged_at
          ? localDate(body.logged_at, await timezoneOf(request.user!.id), body.date ?? owned.date)
          : body.date;

        const updated = await updateEntry(id, {
          slot: body.slot,
          date,
          loggedAt: body.logged_at ? new Date(body.logged_at) : undefined,
          items: body.items,
        });
        await app.recomputer.recomputeFrom(request.user!.id, owned.date);
        if (updated.date !== owned.date) {
          await app.recomputer.recomputeFrom(request.user!.id, updated.date);
        }
        return updated;
      },
    );

    app.delete('/entries/:id', { preHandler: requireAuth }, async (request, reply) => {
      const { id } = request.params as { id: string };
      const owned = await findOwned(request.user!.id, id);
      if (!owned) throw notFound();
      await deleteEntry(id);
      await app.recomputer.recomputeFrom(request.user!.id, owned.date);
      return reply.code(204).send();
    });

    done();
  },
  { name: 'entries-routes', dependencies: ['llm', 'nutrition', 'scoring'] },
);
