import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Slot } from '@platewise/shared';
import { buildApp } from '../app.js';
import { ExtractionError, type ExtractedItem } from '../llm/index.js';
import { resetTestDb, setupTestDb } from '../test/db.js';

const extracted: ExtractedItem = {
  name: 'porridge with milk',
  quantity: 250,
  unit: 'g',
  quantity_source: 'assumed',
  confidence: 0.8,
  nova_hint: 1,
  food_group_hint: 'grains',
};

// The app is built once; each test swaps in the extraction behaviour it needs.
let extractImpl: (text: string, slot: Slot) => Promise<ExtractedItem[]>;
let app: FastifyInstance;

beforeAll(async () => {
  await setupTestDb();
  app = buildApp({ llm: { extract: (text, slot) => extractImpl(text, slot) } });
  await app.ready();
});
afterAll(() => app.close());
beforeEach(() => {
  extractImpl = async () => [extracted];
  return resetTestDb();
});

async function cookie(): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/signup',
    payload: { email: `u${Date.now()}-${Math.random()}@example.com`, password: 'hunter2hunter2' },
  });
  return `pw_session=${res.cookies.find((c) => c.name === 'pw_session')?.value}`;
}

const parse = (
  headers: Record<string, string>,
  payload: Record<string, unknown>,
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/entries/parse', headers, payload });

describe('POST /entries/parse', () => {
  it('401s without a session', async () => {
    const res = await parse({}, { slot: 'breakfast', text: 'porridge' });
    expect(res.statusCode).toBe(401);
  });

  it('400s on a bad slot', async () => {
    const res = await parse({ cookie: await cookie() }, { slot: 'brunch', text: 'x' });
    expect(res.statusCode).toBe(400);
  });

  it('returns contract-shaped items with zeroed nutrition', async () => {
    const res = await parse(
      { cookie: await cookie() },
      { slot: 'breakfast', text: 'porridge and milk' },
    );
    expect(res.statusCode).toBe(200);
    expect(res.json().items).toEqual([
      {
        name: 'porridge with milk',
        quantity: 250,
        unit: 'g',
        kcal: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
        nova_group: 1,
        nova_source: 'llm',
        food_group: 'grains',
        assumed_quantity: true,
        estimated: true,
        confidence: 0.8,
      },
    ]);
  });

  it('coerces an unknown food group and a household unit', async () => {
    extractImpl = async () => [
      { ...extracted, unit: 'slice', food_group_hint: 'mystery', quantity_source: 'stated' },
    ];
    const res = await parse(
      { cookie: await cookie() },
      { slot: 'lunch', text: 'a slice of toast' },
    );
    const item = res.json().items[0];
    expect(item.unit).toBe('g');
    expect(item.food_group).toBe('other');
    expect(item.assumed_quantity).toBe(false);
  });

  it('surfaces a clean 422 with the text preserved when extraction fails', async () => {
    extractImpl = async () => {
      throw new ExtractionError('two weetabix and a coffee');
    };
    const res = await parse(
      { cookie: await cookie() },
      { slot: 'breakfast', text: 'two weetabix and a coffee' },
    );
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe('extraction_failed');
    expect(res.json().error.details).toEqual({ text: 'two weetabix and a coffee' });
  });
});
