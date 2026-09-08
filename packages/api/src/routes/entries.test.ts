import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Slot } from '@platewise/shared';
import { buildApp } from '../app.js';
import { db } from '../db/index.js';
import { foods } from '../db/schema.js';
import { ExtractionError, type ExtractedItem } from '../llm/index.js';
import type { MacroEstimate } from '../llm/types.js';
import type { SourceResult } from '../nutrition/types.js';
import { resetTestDb, setupTestDb } from '../test/db.js';

const extracted: ExtractedItem = {
  name: 'grilled chicken breast',
  quantity: 200,
  unit: 'g',
  quantity_source: 'stated',
  confidence: 0.8,
  nova_hint: 1,
  food_group_hint: 'meat',
};

// Swappable per test.
let extractImpl: (text: string, slot: Slot) => Promise<ExtractedItem[]>;
let estimateImpl: (name: string) => Promise<MacroEstimate>;
const off = vi.fn<(q: string) => Promise<SourceResult | null>>();
const usda = vi.fn<(q: string) => Promise<SourceResult | null>>();

let app: FastifyInstance;

beforeAll(async () => {
  await setupTestDb();
  app = buildApp({
    llm: {
      extract: (text, slot) => extractImpl(text, slot),
      estimateMacros: (name) => estimateImpl(name),
    },
    off: (q) => off(q),
    usda: (q) => usda(q),
  });
  await app.ready();
});
afterAll(() => app.close());
beforeEach(() => {
  extractImpl = async () => [extracted];
  estimateImpl = async () => ({
    kcalPer100g: 160,
    proteinPer100g: 30,
    carbsPer100g: 0,
    fatPer100g: 4,
  });
  off.mockReset().mockResolvedValue(null);
  usda.mockReset().mockResolvedValue(null);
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
  payload: Record<string, unknown> = { slot: 'lunch', text: 'grilled chicken' },
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/entries/parse', headers, payload });

const offHit: SourceResult = {
  name: 'Chicken breast, grilled',
  externalId: '12345',
  kcalPer100g: 165,
  proteinPer100g: 31,
  carbsPer100g: 0,
  fatPer100g: 3.6,
  novaGroup: 1,
  foodGroup: null,
};

describe('POST /entries/parse — auth & validation', () => {
  it('401s without a session', async () => {
    expect((await parse({})).statusCode).toBe(401);
  });

  it('400s on a bad slot', async () => {
    const res = await parse({ cookie: await cookie() }, { slot: 'brunch', text: 'x' });
    expect(res.statusCode).toBe(400);
  });

  it('surfaces a clean 422 with the text preserved when extraction fails', async () => {
    extractImpl = async () => {
      throw new ExtractionError('two weetabix');
    };
    const res = await parse(
      { cookie: await cookie() },
      { slot: 'breakfast', text: 'two weetabix' },
    );
    expect(res.statusCode).toBe(422);
    expect(res.json().error.details).toEqual({ text: 'two weetabix' });
  });
});

describe('POST /entries/parse — resolution ladder', () => {
  it('resolves from the foods cache without calling any source', async () => {
    await db.insert(foods).values({
      name: 'Grilled chicken breast',
      normalisedName: 'grilled chicken breast',
      source: 'usda',
      externalId: null,
      kcalPer100g: 165,
      proteinPer100g: 31,
      carbsPer100g: 0,
      fatPer100g: 3.6,
      novaGroup: null,
      foodGroup: 'meat',
    });

    const res = await parse({ cookie: await cookie() });
    const item = res.json().items[0];

    expect(off).not.toHaveBeenCalled();
    expect(usda).not.toHaveBeenCalled();
    expect(item.kcal).toBeCloseTo(330); // 165 * 200/100
    expect(item.protein_g).toBeCloseTo(62);
    expect(item.estimated).toBe(false);
    expect(item.nova_source).toBe('llm'); // cache row had no nova_group
    expect(item.nova_group).toBe(1); // from the hint
  });

  it('resolves from Open Food Facts and writes it through to the cache', async () => {
    off.mockResolvedValue(offHit);

    const res = await parse({ cookie: await cookie() });
    const item = res.json().items[0];

    expect(off).toHaveBeenCalledOnce();
    expect(usda).not.toHaveBeenCalled();
    expect(item.kcal).toBeCloseTo(330); // 165 * 2
    expect(item.nova_source).toBe('database');
    expect(item.estimated).toBe(false);

    const [cached] = await db.select().from(foods);
    expect(cached?.normalisedName).toBe('grilled chicken breast');
    expect(cached?.source).toBe('off');
    expect(cached?.foodGroup).toBe('meat'); // hint filled the gap OFF left
  });

  it('falls through to USDA when Open Food Facts errors', async () => {
    off.mockRejectedValue(new Error('OFF 503'));
    usda.mockResolvedValue({ ...offHit, name: 'Chicken, broilers', novaGroup: null });

    const res = await parse({ cookie: await cookie() });
    const item = res.json().items[0];

    expect(off).toHaveBeenCalledOnce();
    expect(usda).toHaveBeenCalledOnce();
    expect(item.nova_source).toBe('llm'); // USDA carries no NOVA → hint
    expect((await db.select().from(foods))[0]?.source).toBe('usda');
  });

  it('uses the LLM estimate when every database misses, flagged estimated', async () => {
    off.mockResolvedValue(null);
    usda.mockResolvedValue(null);
    const estimate = vi.fn(estimateImpl);
    estimateImpl = estimate;

    const res = await parse({ cookie: await cookie() });
    const item = res.json().items[0];

    expect(estimate).toHaveBeenCalledWith('grilled chicken breast');
    expect(item.estimated).toBe(true);
    expect(item.nova_source).toBe('llm');
    expect(item.kcal).toBeCloseTo(320); // 160 * 2
    expect((await db.select().from(foods))[0]?.source).toBe('llm');
  });

  it('returns zero macros (still estimated) when even the LLM estimate fails', async () => {
    estimateImpl = async () => {
      throw new Error('model unavailable');
    };
    const res = await parse({ cookie: await cookie() });
    const item = res.json().items[0];
    expect(item.kcal).toBe(0);
    expect(item.estimated).toBe(true);
  });

  it('converts a household unit before scaling', async () => {
    extractImpl = async () => [
      { ...extracted, unit: 'slice', quantity: 2, quantity_source: 'stated' },
    ];
    off.mockResolvedValue(offHit); // 165 kcal/100g
    const res = await parse({ cookie: await cookie() });
    const item = res.json().items[0];
    expect(item.unit).toBe('g');
    expect(item.quantity).toBe(60); // 2 slices * 30 g
    expect(item.kcal).toBeCloseTo(99); // 165 * 60/100
  });
});
