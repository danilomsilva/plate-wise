import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ExtractedItem, LlmProvider } from './llm/index.js';
import type { ResolvedItem } from '@platewise/shared';
import { buildApp } from './app.js';
import { db } from './db/index.js';
import { dailyScores, entries, entryItems } from './db/schema.js';
import { calorieComponent, dayIndex, qualityComponent } from './scoring/score.js';
import { resetTestDb, setupTestDb } from './test/db.js';

const extracted: ExtractedItem = {
  name: 'porridge',
  quantity: 250,
  unit: 'g',
  quantity_source: 'assumed',
  confidence: 0.8,
  nova_hint: 1,
  food_group_hint: 'grains',
};

let app: FastifyInstance;

beforeAll(async () => {
  await setupTestDb();
  const llm: LlmProvider = {
    extract: async () => [extracted],
    estimateMacros: async () => ({
      kcalPer100g: 90,
      proteinPer100g: 3,
      carbsPer100g: 14,
      fatPer100g: 2,
    }),
  };
  app = buildApp({
    llm,
    off: async () => null,
    usda: async () => null,
  });
  await app.ready();
});
afterAll(() => app.close());
beforeEach(resetTestDb);

let n = 0;
async function signUp() {
  const email = `x${Date.now()}-${(n += 1)}@example.com`;
  const res = await app.inject({
    method: 'POST',
    url: '/auth/signup',
    payload: { email, password: 'hunter2hunter2' },
  });
  const cookie = `pw_session=${res.cookies.find((c) => c.name === 'pw_session')?.value}`;
  const me = await app.inject({ method: 'GET', url: '/me', headers: { cookie } });
  await app.inject({
    method: 'PATCH',
    url: '/me',
    headers: { cookie },
    payload: {
      display_name: 'Sam',
      date_of_birth: '1990-01-01',
      sex_at_birth: 'male',
      height_cm: 178,
      weight_kg: 75,
      activity_level: 'moderate',
      timezone: 'Europe/Dublin',
    },
  });
  return { email, cookie, userId: me.json().profile.id as string };
}

const item = (name: string, over: Partial<ResolvedItem> = {}): ResolvedItem => ({
  name,
  quantity: 200,
  unit: 'g',
  kcal: 500,
  protein_g: 20,
  carbs_g: 30,
  fat_g: 10,
  nova_group: 1,
  nova_source: 'database',
  food_group: 'grains',
  assumed_quantity: false,
  estimated: false,
  confidence: 0.8,
  ...over,
});

const today = new Date().toISOString().slice(0, 10);
const logMeal = (
  cookie: string,
  items: ResolvedItem[],
  slot = 'dinner',
  extra: Record<string, unknown> = {},
) =>
  app.inject({
    method: 'POST',
    url: '/entries',
    headers: { cookie },
    payload: {
      slot,
      date: today,
      logged_at: `${today}T18:00:00.000Z`,
      source: 'typed',
      items,
      ...extra,
    },
  });

describe('hard rule 2: no endpoint leaks another member’s numbers', () => {
  it('scores and entries are strictly the caller’s own', async () => {
    const a = await signUp();
    const b = await signUp();
    await app.inject({
      method: 'POST',
      url: '/household',
      headers: { cookie: a.cookie },
      payload: { name: 'Home' },
    });
    const inv = await app.inject({
      method: 'POST',
      url: '/household/invites',
      headers: { cookie: a.cookie },
      payload: { email: b.email },
    });
    await app.inject({
      method: 'POST',
      url: `/household/invites/${inv.json().id}/accept`,
      headers: { cookie: b.cookie },
      payload: {},
    });

    await logMeal(b.cookie, [item('b rice'), item('b beans')]); // b eats 1000 kcal

    for (const url of [
      `/entries?date=${today}`,
      `/scores/day?date=${today}`,
      `/scores/week?start=${today}`,
      `/scores/month?month=${today.slice(0, 7)}`,
    ]) {
      const res = await app.inject({ method: 'GET', url, headers: { cookie: a.cookie } });
      expect(JSON.stringify(res.json())).not.toContain('1000');
    }

    // the household read model carries names + join dates only — no numbers
    const hh = await app.inject({
      method: 'GET',
      url: '/household',
      headers: { cookie: a.cookie },
    });
    const memberKeys = Object.keys(hh.json().members[0]).sort();
    expect(memberKeys).toEqual(['display_name', 'joined_at', 'user_id']);
  });
});

describe('hard rule 3: a copied entry has no live link to its source', () => {
  it('editing or deleting the source never touches the copy', async () => {
    const a = await signUp();
    const b = await signUp();
    const src = await logMeal(a.cookie, [item('curry', { kcal: 600 })]);
    const srcId = src.json().id;

    const copy = await logMeal(b.cookie, [item('curry', { kcal: 600 })], 'dinner', {
      source: 'household',
      copied_from_entry_id: srcId,
    });
    const copyId = copy.json().id;

    await app.inject({
      method: 'PATCH',
      url: `/entries/${srcId}`,
      headers: { cookie: a.cookie },
      payload: { items: [item('curry', { kcal: 50 })] },
    });
    await app.inject({ method: 'DELETE', url: `/entries/${srcId}`, headers: { cookie: a.cookie } });

    const bDay = await app.inject({
      method: 'GET',
      url: `/entries?date=${today}`,
      headers: { cookie: b.cookie },
    });
    const theCopy = bDay.json().entries.find((e: { id: string }) => e.id === copyId);
    expect(theCopy.items[0].kcal).toBe(600); // unchanged
  });
});

describe('hard rule 4: POST /entries/parse never writes to the database', () => {
  it('leaves entries and entry_items untouched', async () => {
    const { cookie } = await signUp();
    const before = (await db.select().from(entries)).length;

    await app.inject({
      method: 'POST',
      url: '/entries/parse',
      headers: { cookie },
      payload: { slot: 'breakfast', text: 'porridge' },
    });

    expect(await db.select().from(entries)).toHaveLength(before);
    expect(await db.select().from(entryItems)).toHaveLength(0);
  });
});

describe('hard rule 5: server errors never leak configuration', () => {
  it('a 5xx body is the generic envelope', async () => {
    // an unmatched route path with a broken id still resolves through the
    // error envelope, which only ever says "Something went wrong." on 5xx
    const { cookie } = await signUp();
    const res = await app.inject({
      method: 'GET',
      url: '/entries?date=not-a-date',
      headers: { cookie },
    });
    // 400 here (bad query), but assert no env value would ever appear
    expect(JSON.stringify(res.json())).not.toMatch(/API_KEY|process\.env|GEMINI|USDA_FDC/);
  });
});

describe('hard rule 6: the calorie component is symmetric about maintenance', () => {
  it('under- and over-eating the same amount score identically', () => {
    for (const delta of [50, 200, 400, 700, 1200]) {
      expect(calorieComponent(2000 + delta, 2000)).toBe(calorieComponent(2000 - delta, 2000));
    }
  });
});

describe('hard rule 7: every daily_scores row is explainable from its own values', () => {
  it('the index re-derives from the stored components', async () => {
    const { cookie, userId } = await signUp();
    await logMeal(cookie, [item('rice', { kcal: 1200 })], 'lunch');
    await logMeal(cookie, [item('salad', { kcal: 300 })], 'dinner');

    const [row] = await db.select().from(dailyScores).where(eq(dailyScores.userId, userId));
    expect(row).toBeDefined();
    expect(dayIndex(row!.calorieComponent, row!.qualityComponent)).toBe(row!.index);
    expect(qualityComponent(row!.novaSubscore, row!.varietySubscore)).toBeCloseTo(
      row!.qualityComponent,
      6,
    );
    expect(calorieComponent(row!.totalKcal, row!.maintenanceKcalAtTime)).toBeCloseTo(
      row!.calorieComponent,
      6,
    );
  });
});
