import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ResolvedItem } from '@platewise/shared';
import { buildApp } from '../app.js';
import { db } from '../db/index.js';
import { dailyScores, users } from '../db/schema.js';
import { resetTestDb, setupTestDb } from '../test/db.js';

let app: FastifyInstance;

beforeAll(async () => {
  await setupTestDb();
  app = buildApp();
  await app.ready();
});
afterAll(() => app.close());
beforeEach(resetTestDb);

async function signUp(weightKg = 70) {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/signup',
    payload: { email: `u${Date.now()}-${Math.random()}@example.com`, password: 'hunter2hunter2' },
  });
  const cookie = `pw_session=${res.cookies.find((c) => c.name === 'pw_session')?.value}`;
  const me = await app.inject({ method: 'GET', url: '/me', headers: { cookie } });
  const userId = me.json().profile.id as string;
  // Onboard so maintenance_kcal is set (drives calorie_component + the me-recompute).
  await app.inject({
    method: 'PATCH',
    url: '/me',
    headers: { cookie },
    payload: {
      display_name: 'Sam',
      date_of_birth: '1990-01-01',
      sex_at_birth: 'male',
      height_cm: 178,
      weight_kg: weightKg,
      activity_level: 'moderate',
      timezone: 'Europe/Dublin',
    },
  });
  return { cookie, userId };
}

const item = (name: string, kcal = 500, novaGroup: 1 | 2 | 3 | 4 = 1): ResolvedItem => ({
  name,
  quantity: 200,
  unit: 'g',
  kcal,
  protein_g: 20,
  carbs_g: 30,
  fat_g: 10,
  nova_group: novaGroup,
  nova_source: 'database',
  food_group: 'grains',
  assumed_quantity: false,
  estimated: false,
  confidence: 0.8,
});

const logMeal = (cookie: string, date: string, items: ResolvedItem[], slot = 'dinner') =>
  app.inject({
    method: 'POST',
    url: '/entries',
    headers: { cookie },
    payload: { slot, date, logged_at: `${date}T18:00:00.000Z`, source: 'typed', items },
  });

const scoreRow = (userId: string, date: string) =>
  db
    .select()
    .from(dailyScores)
    .where(and(eq(dailyScores.userId, userId), eq(dailyScores.date, date)))
    .limit(1)
    .then((r) => r[0]);

describe('score recompute cascade', () => {
  it('materialises the day score when an entry is created', async () => {
    const { cookie, userId } = await signUp();
    await logMeal(cookie, '2026-09-10', [item('rice', 1200), item('chicken', 900)], 'lunch');
    // a second slot so the day is complete
    await logMeal(cookie, '2026-09-10', [item('salad', 300)], 'dinner');

    const row = await scoreRow(userId, '2026-09-10');
    expect(row).toBeDefined();
    expect(row!.totalKcal).toBe(2400);
    expect(row!.complete).toBe(true);

    const res = await app.inject({
      method: 'GET',
      url: '/scores/day?date=2026-09-10',
      headers: { cookie },
    });
    expect(res.json().score.total_kcal).toBe(2400);
    expect(res.json().breakdown.nova_items).toHaveLength(3);
  });

  it('editing a 3-day-old entry cascades forward into a later day’s variety window', async () => {
    const { cookie, userId } = await signUp();
    // first entry far in the past so the variety window is full by September
    await logMeal(cookie, '2026-07-01', [item('oats')]);
    await logMeal(cookie, '2026-09-01', [item('apple'), item('banana')]);
    const editId = (await logMeal(cookie, '2026-09-04', [item('bread')])).json().id;

    const before = await scoreRow(userId, '2026-09-04');
    // window 2026-08-22..2026-09-04: apple, banana, bread (oats is out of window)
    expect(before!.varietyDistinctFoods).toBe(3);

    // add two more distinct foods to the 3-day-old entry
    await app.inject({
      method: 'PATCH',
      url: `/entries/${editId}`,
      headers: { cookie },
      payload: { items: [item('bread'), item('cheese'), item('tomato')] },
    });

    const after = await scoreRow(userId, '2026-09-04');
    expect(after!.varietyDistinctFoods).toBeGreaterThan(before!.varietyDistinctFoods!);
  });

  it('deleting an entry removes its day and re-scores the following days', async () => {
    const { cookie, userId } = await signUp();
    await logMeal(cookie, '2026-07-01', [item('oats')]);
    const delId = (await logMeal(cookie, '2026-09-05', [item('apple'), item('pear')])).json().id;
    await logMeal(cookie, '2026-09-08', [item('rice')]);

    const before = await scoreRow(userId, '2026-09-08');
    await app.inject({ method: 'DELETE', url: `/entries/${delId}`, headers: { cookie } });

    expect(await scoreRow(userId, '2026-09-05')).toBeUndefined();
    const after = await scoreRow(userId, '2026-09-08');
    expect(after!.varietyDistinctFoods).toBeLessThan(before!.varietyDistinctFoods!);
  });

  it('a PATCH /me weight change re-scores every logged day', async () => {
    const { cookie, userId } = await signUp(70);
    await logMeal(cookie, '2026-09-10', [item('rice', 1000)], 'lunch');
    const before = await scoreRow(userId, '2026-09-10');

    await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { cookie },
      payload: { weight_kg: 95 },
    });

    const after = await scoreRow(userId, '2026-09-10');
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    expect(after!.maintenanceKcalAtTime).not.toBe(before!.maintenanceKcalAtTime);
    expect(after!.maintenanceKcalAtTime).toBe(u!.maintenanceKcal);
  });
});

describe('score endpoints', () => {
  it('week and month return sane shapes with no history', async () => {
    const { cookie } = await signUp();
    const week = await app.inject({
      method: 'GET',
      url: '/scores/week?start=2026-09-07',
      headers: { cookie },
    });
    expect(week.json().days).toHaveLength(7);
    expect(week.json().average).toBeNull();

    const month = await app.inject({
      method: 'GET',
      url: '/scores/month?month=2026-09',
      headers: { cookie },
    });
    expect(month.json().days).toHaveLength(30);
    expect(month.json().comparison).toBeUndefined();
  });
});
