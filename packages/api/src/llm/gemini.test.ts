import { describe, expect, it, vi } from 'vitest';
import { config } from '../config/index.js';
import { createGeminiProvider } from './gemini.js';
import { ExtractionError } from './types.js';

const validResponse = JSON.stringify({
  items: [
    {
      name: 'porridge with milk',
      quantity: 250,
      unit: 'g',
      quantity_source: 'assumed',
      confidence: 0.7,
      nova_hint: 1,
      food_group_hint: 'grains',
    },
  ],
});

describe('createGeminiProvider.extract', () => {
  it('returns validated items on a good first response', async () => {
    const generate = vi.fn().mockResolvedValue(validResponse);
    const provider = createGeminiProvider({ generate });

    const items = await provider.extract('porridge', 'breakfast');

    expect(generate).toHaveBeenCalledTimes(1);
    expect(items[0]!.name).toBe('porridge with milk');
  });

  it('retries once on malformed output, then succeeds', async () => {
    const generate = vi.fn().mockResolvedValueOnce('not json').mockResolvedValueOnce(validResponse);
    const provider = createGeminiProvider({ generate });

    const items = await provider.extract('porridge', 'breakfast');

    expect(generate).toHaveBeenCalledTimes(2);
    expect(items).toHaveLength(1);
  });

  it('gives up after LLM_MAX_RETRIES and raises ExtractionError with the text', async () => {
    const generate = vi.fn().mockResolvedValue('{ not valid');
    const provider = createGeminiProvider({ generate });

    await expect(provider.extract('two weetabix', 'breakfast')).rejects.toMatchObject({
      name: 'ExtractionError',
      statusCode: 422,
      details: { text: 'two weetabix' },
    });
    expect(generate).toHaveBeenCalledTimes(config.llm.LLM_MAX_RETRIES + 1);
    await expect(provider.extract('x', 'lunch')).rejects.toBeInstanceOf(ExtractionError);
  });
});

describe('createGeminiProvider.estimateMacros', () => {
  const macros = JSON.stringify({
    kcalPer100g: 165,
    proteinPer100g: 31,
    carbsPer100g: 0,
    fatPer100g: 3.6,
  });

  it('returns the validated per-100g estimate', async () => {
    const generate = vi.fn().mockResolvedValue(macros);
    const provider = createGeminiProvider({ generate });
    await expect(provider.estimateMacros('grilled chicken breast')).resolves.toEqual({
      kcalPer100g: 165,
      proteinPer100g: 31,
      carbsPer100g: 0,
      fatPer100g: 3.6,
    });
  });

  it('retries then throws when the estimate never validates', async () => {
    const generate = vi.fn().mockResolvedValue('{"kcalPer100g":"lots"}');
    const provider = createGeminiProvider({ generate });
    await expect(provider.estimateMacros('mystery stew')).rejects.toThrow();
    expect(generate).toHaveBeenCalledTimes(config.llm.LLM_MAX_RETRIES + 1);
  });
});
