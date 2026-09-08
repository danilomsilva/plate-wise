import { Ajv, type JSONSchemaType } from 'ajv';
import type { ExtractedItem, MacroEstimate } from './types.js';

interface ExtractionResponse {
  items: ExtractedItem[];
}

/** Also handed to Gemini as the response schema so JSON mode returns this shape. */
export const extractionJsonSchema: JSONSchemaType<ExtractionResponse> = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'name',
          'quantity',
          'unit',
          'quantity_source',
          'confidence',
          'nova_hint',
          'food_group_hint',
        ],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 200 },
          quantity: { type: 'number', exclusiveMinimum: 0 },
          unit: { type: 'string', minLength: 1, maxLength: 20 },
          quantity_source: { type: 'string', enum: ['stated', 'assumed'] },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          nova_hint: { type: 'integer', enum: [1, 2, 3, 4] },
          food_group_hint: { type: 'string', minLength: 1, maxLength: 40 },
        },
      },
    },
  },
};

export const macroEstimateJsonSchema: JSONSchemaType<MacroEstimate> = {
  type: 'object',
  additionalProperties: false,
  required: ['kcalPer100g', 'proteinPer100g', 'carbsPer100g', 'fatPer100g'],
  properties: {
    kcalPer100g: { type: 'number', minimum: 0, maximum: 900 },
    proteinPer100g: { type: 'number', minimum: 0, maximum: 100 },
    carbsPer100g: { type: 'number', minimum: 0, maximum: 100 },
    fatPer100g: { type: 'number', minimum: 0, maximum: 100 },
  },
};

const ajv = new Ajv({ allErrors: true, removeAdditional: false });
const validate = ajv.compile(extractionJsonSchema);
const validateMacros = ajv.compile(macroEstimateJsonSchema);

/**
 * Parse and schema-check a raw model response. Throws on invalid JSON or a
 * shape mismatch — the caller decides whether to retry.
 */
export function validateExtraction(raw: string): ExtractedItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('extraction response was not valid JSON');
  }
  if (!validate(parsed)) {
    throw new Error(`extraction response failed schema: ${ajv.errorsText(validate.errors)}`);
  }
  return (parsed as ExtractionResponse).items;
}

/** Parse and schema-check a raw macro-estimate response. Throws on failure. */
export function validateMacroEstimate(raw: string): MacroEstimate {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('macro estimate was not valid JSON');
  }
  if (!validateMacros(parsed)) {
    throw new Error(`macro estimate failed schema: ${ajv.errorsText(validateMacros.errors)}`);
  }
  return parsed as MacroEstimate;
}
