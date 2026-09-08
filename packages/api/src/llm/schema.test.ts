import { describe, expect, it } from 'vitest';
import { validateExtraction } from './schema.js';

const goodItem = {
  name: 'grilled chicken breast',
  quantity: 150,
  unit: 'g',
  quantity_source: 'assumed',
  confidence: 0.82,
  nova_hint: 1,
  food_group_hint: 'meat',
};

describe('validateExtraction', () => {
  it('returns the items for a well-formed response', () => {
    const items = validateExtraction(JSON.stringify({ items: [goodItem] }));
    expect(items).toHaveLength(1);
    expect(items[0]!.name).toBe('grilled chicken breast');
  });

  it('throws on non-JSON', () => {
    expect(() => validateExtraction('sorry, I could not do that')).toThrow(/not valid JSON/);
  });

  it('throws when items is empty', () => {
    expect(() => validateExtraction(JSON.stringify({ items: [] }))).toThrow(/schema/);
  });

  it('throws on a missing required field', () => {
    const missing: Partial<typeof goodItem> = { ...goodItem };
    delete missing.confidence;
    expect(() => validateExtraction(JSON.stringify({ items: [missing] }))).toThrow(/schema/);
  });

  it('throws on an out-of-range nova_hint', () => {
    expect(() =>
      validateExtraction(JSON.stringify({ items: [{ ...goodItem, nova_hint: 7 }] })),
    ).toThrow(/schema/);
  });

  it('throws on an unexpected extra property', () => {
    expect(() =>
      validateExtraction(JSON.stringify({ items: [{ ...goodItem, kcal: 250 }] })),
    ).toThrow(/schema/);
  });
});
