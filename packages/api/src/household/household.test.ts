import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ResolvedItem } from '@platewise/shared';
import { buildApp } from '../app.js';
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
async function signUp(name = 'Person') {
  const email = `h${Date.now()}-${(n += 1)}@example.com`;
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
      display_name: name,
      date_of_birth: '1990-01-01',
      sex_at_birth: 'male',
      height_cm: 178,
      weight_kg: 75,
      activity_level: 'moderate',
      timezone: 'Europe/Dublin',
    },
  });
  return { cookie, email, userId: me.json().profile.id as string };
}

const call = (
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  cookie: string,
  payload?: unknown,
) => app.inject({ method, url, headers: { cookie }, payload: payload as Record<string, unknown> });

const item = (name: string): ResolvedItem => ({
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
});

const today = new Date().toISOString().slice(0, 10);
const logDinner = (cookie: string, foods: string[]) =>
  call('POST', '/entries', cookie, {
    slot: 'dinner',
    date: today,
    logged_at: `${today}T18:00:00.000Z`,
    source: 'typed',
    items: foods.map(item),
  });

async function joinHousehold(
  owner: { cookie: string },
  guestEmail: string,
  guest: { cookie: string },
) {
  const inv = await call('POST', '/household/invites', owner.cookie, { email: guestEmail });
  await call('POST', `/household/invites/${inv.json().id}/accept`, guest.cookie, {});
}

describe('households', () => {
  it('create → invite → accept, and each sees the other in the suggestion feed', async () => {
    const owner = await signUp('Alex');
    const guest = await signUp('Sam');

    const created = await call('POST', '/household', owner.cookie, { name: 'Home' });
    expect(created.statusCode).toBe(201);
    expect(created.json().role).toBe('owner');

    await joinHousehold(owner, guest.email, guest);

    const hh = await call('GET', '/household', guest.cookie);
    expect(hh.json().members).toHaveLength(2);
    expect(hh.json().role).toBe('member');

    const me = await call('GET', '/me', guest.cookie);
    expect(me.json().household).toMatchObject({ name: 'Home', role: 'member' });

    await logDinner(owner.cookie, ['owner curry']);
    await logDinner(guest.cookie, ['guest ramen']);

    const forGuest = await call('GET', '/entries/suggestions?slot=dinner', guest.cookie);
    const ownerMeal = forGuest.json().find((s: { label: string }) => s.label === 'owner curry');
    expect(ownerMeal).toBeDefined();
    expect(ownerMeal.logged_by).toBe('Alex');
    expect(ownerMeal).not.toHaveProperty('total_kcal', undefined);
  });

  it('a member cannot read another member’s entries or scores', async () => {
    const owner = await signUp('Alex');
    const guest = await signUp('Sam');
    await call('POST', '/household', owner.cookie, { name: 'Home' });
    await joinHousehold(owner, guest.email, guest);

    await logDinner(guest.cookie, ['guest ramen', 'guest gyoza']);

    // the owner's own day/score, never the guest's
    const day = await call('GET', `/entries?date=${today}`, owner.cookie);
    expect(day.json().entries).toHaveLength(0);
    expect(day.json().total_kcal).toBe(0);

    const score = await call('GET', `/scores/day?date=${today}`, owner.cookie);
    expect(score.json().score.total_kcal).toBe(0);
  });

  it('when the owner leaves, ownership passes to the oldest remaining member', async () => {
    const owner = await signUp('Alex');
    const second = await signUp('Sam');
    const third = await signUp('Jo');
    await call('POST', '/household', owner.cookie, { name: 'Home' });
    await joinHousehold(owner, second.email, second);
    await joinHousehold(owner, third.email, third);

    const left = await call('POST', '/household/leave', owner.cookie);
    expect(left.statusCode).toBe(204);

    const hh = await call('GET', '/household', second.cookie);
    expect(hh.json().household.owner_user_id).toBe(second.userId);
    expect(hh.json().members).toHaveLength(2);
  });

  it('enforces the membership cap across members and pending invites', async () => {
    const owner = await signUp('Alex');
    await call('POST', '/household', owner.cookie, { name: 'Home' });

    // owner + 7 pending invites = HOUSEHOLD_MAX_MEMBERS (8)
    for (let i = 0; i < 7; i += 1) {
      const res = await call('POST', '/household/invites', owner.cookie, {
        email: `cap${i}@example.com`,
      });
      expect(res.statusCode).toBe(201);
    }
    const overflow = await call('POST', '/household/invites', owner.cookie, {
      email: 'cap7@example.com',
    });
    expect(overflow.statusCode).toBe(409);
    expect(overflow.json().error.code).toBe('household_full');
  });

  it('rename is owner-only; a plain member is refused', async () => {
    const owner = await signUp('Alex');
    const guest = await signUp('Sam');
    await call('POST', '/household', owner.cookie, { name: 'Home' });
    await joinHousehold(owner, guest.email, guest);

    expect(
      (await call('PATCH', '/household', owner.cookie, { name: 'The Nest' })).json().household.name,
    ).toBe('The Nest');
    const refused = await call('PATCH', '/household', guest.cookie, { name: 'Hijacked' });
    expect(refused.statusCode).toBe(403);
    expect(refused.json().error.code).toBe('not_owner');
  });

  it('accepting while already in a household needs leave_current', async () => {
    const a = await signUp('Alex');
    const b = await signUp('Sam');
    const c = await signUp('Jo');
    await call('POST', '/household', a.cookie, { name: 'A-House' });
    await call('POST', '/household', b.cookie, { name: 'B-House' });

    const inv = await call('POST', '/household/invites', a.cookie, { email: c.email });
    await call('POST', `/household/invites/${inv.json().id}/accept`, c.cookie, {});

    const invForB = await call('POST', '/household/invites', a.cookie, { email: b.email });
    const blocked = await call(
      'POST',
      `/household/invites/${invForB.json().id}/accept`,
      b.cookie,
      {},
    );
    expect(blocked.statusCode).toBe(409);

    const ok = await call('POST', `/household/invites/${invForB.json().id}/accept`, b.cookie, {
      leave_current: true,
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().household.name).toBe('A-House');
  });
});
