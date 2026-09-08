import type { Slot } from '@platewise/shared';

/**
 * One item as the extraction step produces it — names, portions and soft hints,
 * no nutrition numbers. See docs/07-llm-extraction.md "Output schema".
 */
export interface ExtractedItem {
  name: string;
  quantity: number;
  /** `g` / `ml` preferred; household units (`tbsp`, `slice`, …) converted in B3. */
  unit: string;
  quantity_source: 'stated' | 'assumed';
  confidence: number;
  nova_hint: 1 | 2 | 3 | 4;
  food_group_hint: string;
}

/** Per-100g macros the LLM estimates when no nutrition database has the food. */
export interface MacroEstimate {
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
}

/**
 * A provider turns meal text + slot into validated `ExtractedItem`s, and (as the
 * last rung of nutrition resolution) estimates per-100g macros for one food.
 * Swapping provider is a new implementation behind this interface; the HTTP
 * contract does not change. Validation and retry live inside each method.
 */
export interface LlmProvider {
  extract(text: string, slot: Slot): Promise<ExtractedItem[]>;
  estimateMacros(name: string): Promise<MacroEstimate>;
}

/** Raised when extraction cannot produce valid items after the retry budget. */
export class ExtractionError extends Error {
  readonly statusCode = 422;
  readonly code = 'extraction_failed';
  readonly details: { text: string };

  constructor(text: string, options?: { cause?: unknown }) {
    super("Couldn't read that meal. Try describing it a little differently.", options);
    this.name = 'ExtractionError';
    this.details = { text };
  }
}
