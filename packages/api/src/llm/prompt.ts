import type { Slot } from '@platewise/shared';
import { config } from '../config/index.js';

export const PROMPT_VERSION = config.llm.PROMPT_VERSION;

/**
 * The extraction prompt. Small and versioned (`PROMPT_VERSION`) — see
 * docs/07-llm-extraction.md. English only; portions assume an adult meal in
 * Ireland; no nutrition numbers here.
 */
export function buildExtractionPrompt(text: string, slot: Slot): string {
  return [
    'You extract the foods from a short meal description into strict JSON.',
    'Return ONLY a JSON object of the form:',
    '{"items":[{"name","quantity","unit","quantity_source","confidence","nova_hint","food_group_hint"}]}',
    'Rules:',
    '- name: plain English food name, lower case.',
    '- quantity: a positive number in `unit`.',
    '- unit: prefer "g" or "ml"; a household unit ("tbsp","slice","cup") is allowed when natural.',
    '- quantity_source: "stated" if the text gives an amount, otherwise "assumed".',
    '- When assuming, use a typical adult portion for a meal in Ireland.',
    '- confidence: 0..1 for how sure you are of the item.',
    '- nova_hint: integer 1..4, your best guess at the NOVA processing group.',
    '- food_group_hint: one of vegetables, fruit, grains, legumes, dairy, meat, fish, nuts_seeds, fats, other.',
    '- The input is English. Do not translate or invent foods that are not described.',
    '- No prose, no markdown, no code fences — JSON only.',
    `Meal slot: ${slot}`,
    `Meal description: ${text}`,
  ].join('\n');
}

/**
 * Macro-estimate prompt — the last rung of nutrition resolution, used only when
 * no food database has the item. Per-100g values for a typical preparation.
 */
export function buildMacroPrompt(name: string): string {
  return [
    'Estimate typical nutrition for the food below, per 100 grams as normally eaten.',
    'Return ONLY JSON: {"kcalPer100g","proteinPer100g","carbsPer100g","fatPer100g"} — all non-negative numbers.',
    'No prose, no markdown.',
    `Food: ${name}`,
  ].join('\n');
}
