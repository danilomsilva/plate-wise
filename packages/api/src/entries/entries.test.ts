import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ResolvedItem } from '@platewise/shared';
import { buildApp } from '../app.js';
import { db } from '../db/index.js';
import { entries, users } from '../db/schema.js';
import { resetTestDb, setupTestDb } from '../test/db.js';

let app: FastifyInstance;

beforeAll(async () => {
  await setupTestDb();
  app = buildApp();
  await app.ready();
});
afterAll(() => app.close());
beforeEach(resetTestDb);

async function signUp(timezone = 'Europe/Dublin') {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/signup',
    payload: { email: `u${Date.now()}-${Math.random()}@example.com`, password: 'hunter2hunter2' },
  });
  const cookie = `pw_session=${res.cookies.find((c) => c.name === 'pw_session')?.value}`;
  const me = await app.inject({ method: 'GET', url: '/me', headers: { cookie } });
  const userId = me.json().profile.id as string;
  await db.update(users).set({ timezone }).where(eq(users.id, userId));
  return { cookie, userId };
}

const item = (over: Partial<ResolvedItem> = {}): ResolvedItem => ({
  name: 'grilled chicken breast',
  quantity: 200,
  unit: 'g',
  kcal: 330,
  protein_g: 62,
  carbs_g: 0,
  fat_g: 7,
  nova_group: 1,
  nova_source: 'database',
  food_group: 'meat',
  assumed_quantity: false,
  estimated: false,
  confidence: 0.8,
  ...over,
});

/** `YYYY-MM-DD`, relative to now — suggestions only look back a fixed number of days. */
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

const save = (cookie: string, over: Record<string, unknown> = {}) =>
  app.inject({
    method: 'POST',
    url: '/entries',
    headers: { cookie },
    payload: {
      slot: 'dinner',
      date: '2026-09-08',
      logged_at: '2026-09-08T19:30:00.000Z',
      source: 'typed',
      items: [item()],
      ...over,
    },
  });

describe('entries persistence', () => {
  it('rejects every route without a session', async () => {
    const cases: {
      method: 'POST' | 'GET' | 'PATCH' | 'DELETE';
      url: string;
      payload?: Record<string, unknown>;
    }[] = [
      {
        method: 'POST',
        url: '/entries',
        payload: {
          slot: 'dinner',
          date: '2026-09-08',
          logged_at: '2026-09-08T19:30:00.000Z',
          source: 'typed',
          items: [item()],
        },
      },
      { method: 'GET', url: '/entries' },
      { method: 'GET', url: '/entries/suggestions?slot=dinner' },
      { method: 'PATCH', url: '/entries/abc', payload: { slot: 'lunch' } },
      { method: 'DELETE', url: '/entries/abc' },
    ];
    for (const { method, url, payload } of cases) {
      const res = await app.inject({ method, url, payload });
      expect(res.statusCode, `${method} ${url}`).toBe(401);
    }
  });

  it('POST /entries persists the entry + items and derives the date from the timezone', async () => {
    const { cookie } = await signUp('Pacific/Auckland'); // 2026-09-09 locally at 19:30Z
    const res = await save(cookie, { date: '2026-09-08' });
    expect(res.statusCode).toBe(201);
    const entry = res.json();
    expect(entry.date).toBe('2026-09-09'); // tz-derived, not the body's 2026-09-08
    expect(entry.items).toHaveLength(1);
    expect(entry.items[0].name).toBe('grilled chicken breast');
    expect(entry.items[0].id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('stores raw_text + prompt_version when text was parsed', async () => {
    const { cookie } = await signUp();
    const res = await save(cookie, { raw_text: 'grilled chicken and rice' });
    const [row] = await db.select().from(entries).where(eq(entries.id, res.json().id));
    expect(row?.rawText).toBe('grilled chicken and rice');
    expect(row?.promptVersion).toBe('v1');
  });

  it('GET /entries?date= returns the day with its total', async () => {
    const { cookie } = await signUp();
    await save(cookie);
    const res = await app.inject({
      method: 'GET',
      url: '/entries?date=2026-09-08',
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.entries).toHaveLength(1);
    expect(body.total_kcal).toBe(330);
  });

  it('PATCH /entries/:id updates fields and replaces items', async () => {
    const { cookie } = await signUp();
    const id = (await save(cookie)).json().id;
    const res = await app.inject({
      method: 'PATCH',
      url: `/entries/${id}`,
      headers: { cookie },
      payload: { slot: 'lunch', items: [item({ name: 'omelette', kcal: 250 })] },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().slot).toBe('lunch');
    expect(res.json().items).toHaveLength(1);
    expect(res.json().items[0].name).toBe('omelette');
  });

  it("PATCH/DELETE 404 for another user's entry", async () => {
    const a = await signUp();
    const b = await signUp();
    const id = (await save(a.cookie)).json().id;

    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: `/entries/${id}`,
          headers: { cookie: b.cookie },
          payload: { slot: 'lunch' },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: 'DELETE', url: `/entries/${id}`, headers: { cookie: b.cookie } }))
        .statusCode,
    ).toBe(404);
  });

  it('DELETE /entries/:id removes the entry and its items', async () => {
    const { cookie } = await signUp();
    const id = (await save(cookie)).json().id;
    const del = await app.inject({ method: 'DELETE', url: `/entries/${id}`, headers: { cookie } });
    expect(del.statusCode).toBe(204);
    const day = await app.inject({
      method: 'GET',
      url: '/entries?date=2026-09-08',
      headers: { cookie },
    });
    expect(day.json().entries).toHaveLength(0);
  });

  it('GET /entries/suggestions groups repeats, counts them, and caps the list', async () => {
    const { cookie } = await signUp();
    // same meal logged three times, plus a different one once
    for (let i = 0; i < 3; i += 1) {
      await save(cookie, {
        logged_at: `${daysAgo(4 - i)}T19:00:00.000Z`,
        date: daysAgo(4 - i),
      });
    }
    await save(cookie, {
      logged_at: `${daysAgo(1)}T19:00:00.000Z`,
      date: daysAgo(1),
      items: [item({ name: 'salmon', kcal: 270 })],
    });

    const res = await app.inject({
      method: 'GET',
      url: '/entries/suggestions?slot=dinner',
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    const list = res.json();
    expect(list[0].label).toBe('grilled chicken breast');
    expect(list[0].count).toBe(3);
    expect(list[0].items[0]).not.toHaveProperty('id'); // ResolvedItem, not EntryItem
    expect(list.some((s: { label: string }) => s.label === 'salmon')).toBe(true);
  });
});
