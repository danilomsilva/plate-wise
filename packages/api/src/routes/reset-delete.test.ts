import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ResolvedItem } from '@platewise/shared';
import { buildApp } from '../app.js';
import { db } from '../db/index.js';
import { entries, resetTokens, users } from '../db/schema.js';
import { resetTestDb, setupTestDb } from '../test/db.js';

let app: FastifyInstance;

beforeAll(async () => {
  await setupTestDb();
  app = buildApp();
  await app.ready();
});
afterAll(() => app.close());
beforeEach(resetTestDb);

let n = 0;
async function signUp() {
  const email = `r${Date.now()}-${(n += 1)}@example.com`;
  const password = 'hunter2hunter2';
  const res = await app.inject({
    method: 'POST',
    url: '/auth/signup',
    payload: { email, password },
  });
  const cookie = `pw_session=${res.cookies.find((c) => c.name === 'pw_session')?.value}`;
  const me = await app.inject({ method: 'GET', url: '/me', headers: { cookie } });
  return { email, password, cookie, userId: me.json().profile.id as string };
}

const login = (email: string, password: string) =>
  app.inject({ method: 'POST', url: '/auth/login', payload: { email, password } });

describe('password reset', () => {
  it('always 204s and issues a token only when the email exists', async () => {
    const { email } = await signUp();

    const known = await app.inject({ method: 'POST', url: '/auth/reset', payload: { email } });
    const unknown = await app.inject({
      method: 'POST',
      url: '/auth/reset',
      payload: { email: 'nobody@example.com' },
    });
    expect(known.statusCode).toBe(204);
    expect(unknown.statusCode).toBe(204);

    const tokens = await db.select().from(resetTokens);
    expect(tokens).toHaveLength(1);
  });

  it('confirm sets the new password, kills sessions, and is single-use', async () => {
    const { email, password, cookie } = await signUp();
    await app.inject({ method: 'POST', url: '/auth/reset', payload: { email } });
    const [tokenRow] = await db.select().from(resetTokens);
    const token = tokenRow!.token;

    const confirm = await app.inject({
      method: 'POST',
      url: '/auth/reset/confirm',
      payload: { token, password: 'brand-new-pass' },
    });
    expect(confirm.statusCode).toBe(204);

    expect((await login(email, password)).statusCode).toBe(401); // old password gone
    expect((await login(email, 'brand-new-pass')).statusCode).toBe(204); // new one works

    // the pre-reset session no longer authenticates
    expect((await app.inject({ method: 'GET', url: '/me', headers: { cookie } })).statusCode).toBe(
      401,
    );

    // token cannot be replayed
    const replay = await app.inject({
      method: 'POST',
      url: '/auth/reset/confirm',
      payload: { token, password: 'another-one' },
    });
    expect(replay.statusCode).toBe(400);
    expect(replay.json().error.code).toBe('invalid_token');
  });

  it('rejects an unknown token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/reset/confirm',
      payload: { token: 'deadbeef', password: 'whatever12' },
    });
    expect(res.statusCode).toBe(400);
  });
});

const item = (name: string): ResolvedItem => ({
  name,
  quantity: 200,
  unit: 'g',
  kcal: 400,
  protein_g: 20,
  carbs_g: 30,
  fat_g: 10,
  nova_group: 1,
  nova_source: 'database',
  food_group: 'grains',
  assumed_quantity: false,
  estimated: false,
  confidence: 0.8,
});

const today = new Date().toISOString().slice(0, 10);
const logMeal = (cookie: string, names: string[], slot = 'dinner') =>
  app.inject({
    method: 'POST',
    url: '/entries',
    headers: { cookie },
    payload: {
      slot,
      date: today,
      logged_at: `${today}T18:00:00.000Z`,
      source: 'typed',
      items: names.map(item),
    },
  });

describe('account deletion', () => {
  it('removes the account and its data and clears the cookie', async () => {
    const { email, password, cookie, userId } = await signUp();
    await logMeal(cookie, ['rice']);

    const del = await app.inject({ method: 'DELETE', url: '/me', headers: { cookie } });
    expect(del.statusCode).toBe(204);
    expect(del.cookies.find((c) => c.name === 'pw_session')?.value).toBe('');

    expect((await login(email, password)).statusCode).toBe(401);
    expect(await db.select().from(entries).where(eq(entries.userId, userId))).toHaveLength(0);
    expect(await db.select().from(users).where(eq(users.id, userId))).toHaveLength(0);
  });

  it('transfers household ownership when the owner deletes their account', async () => {
    const owner = await signUp();
    const member = await signUp();
    await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { cookie: member.cookie },
      payload: { display_name: 'Sam' },
    });
    await app.inject({
      method: 'POST',
      url: '/household',
      headers: { cookie: owner.cookie },
      payload: { name: 'Home' },
    });
    const inv = await app.inject({
      method: 'POST',
      url: '/household/invites',
      headers: { cookie: owner.cookie },
      payload: { email: member.email },
    });
    await app.inject({
      method: 'POST',
      url: `/household/invites/${inv.json().id}/accept`,
      headers: { cookie: member.cookie },
      payload: {},
    });

    await app.inject({ method: 'DELETE', url: '/me', headers: { cookie: owner.cookie } });

    const hh = await app.inject({
      method: 'GET',
      url: '/household',
      headers: { cookie: member.cookie },
    });
    expect(hh.json()).not.toBeNull();
    expect(hh.json().household.owner_user_id).toBe(member.userId);
    expect(hh.json().members).toHaveLength(1);
  });

  it("leaves a co-member's copied entry intact", async () => {
    const a = await signUp();
    const b = await signUp();
    const src = await logMeal(a.cookie, ['a curry']);
    const srcId = src.json().id;

    // b saves a household copy of a's meal
    const copy = await app.inject({
      method: 'POST',
      url: '/entries',
      headers: { cookie: b.cookie },
      payload: {
        slot: 'dinner',
        date: today,
        logged_at: `${today}T19:00:00.000Z`,
        source: 'household',
        copied_from_entry_id: srcId,
        items: [item('a curry')],
      },
    });
    const copyId = copy.json().id;

    await app.inject({ method: 'DELETE', url: '/me', headers: { cookie: a.cookie } });

    const bDay = await app.inject({
      method: 'GET',
      url: `/entries?date=${today}`,
      headers: { cookie: b.cookie },
    });
    expect(bDay.json().entries.map((e: { id: string }) => e.id)).toContain(copyId);
  });
});
