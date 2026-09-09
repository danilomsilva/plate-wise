import type { Slot } from '@platewise/shared';
import { config } from '../config/index.js';
import { buildExtractionPrompt, buildMacroPrompt } from './prompt.js';
import {
  extractionJsonSchema,
  macroEstimateJsonSchema,
  validateExtraction,
  validateMacroEstimate,
} from './schema.js';
import {
  ExtractionError,
  type ExtractedItem,
  type LlmProvider,
  type MacroEstimate,
} from './types.js';

/**
 * The one network seam — takes a prompt and the JSON schema the response must
 * match, returns the model's raw text.
 */
export type GenerateText = (prompt: string, responseSchema: unknown) => Promise<string>;

/** Lazily builds the real Gemini call; importing this module makes no request. */
function geminiGenerate(model: string): GenerateText {
  return async (prompt, responseSchema) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: responseSchema,
        temperature: 0,
      },
    });
    return res.text ?? '';
  };
}

/** Run `parse(generate(prompt))`, retrying `LLM_MAX_RETRIES` times on failure. */
async function withRetry<T>(
  generate: GenerateText,
  prompt: string,
  responseSchema: unknown,
  parse: (raw: string) => T,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= config.llm.LLM_MAX_RETRIES; attempt += 1) {
    try {
      return parse(await generate(prompt, responseSchema));
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/**
 * Gemini provider. `generate` is injectable so the retry/validation paths are
 * testable without touching the API. `extract` raises `ExtractionError` (with
 * the user's text) once the retry budget is spent; `estimateMacros` lets the
 * error propagate so nutrition resolution can fall through to zeros.
 */
export function createGeminiProvider(
  opts: { generate?: GenerateText; model?: string } = {},
): LlmProvider {
  const model = opts.model ?? config.llm.LLM_MODEL;
  const generate = opts.generate ?? geminiGenerate(model);

  return {
    async extract(text: string, slot: Slot): Promise<ExtractedItem[]> {
      try {
        return await withRetry(
          generate,
          buildExtractionPrompt(text, slot),
          extractionJsonSchema,
          validateExtraction,
        );
      } catch (err) {
        throw new ExtractionError(text, { cause: err });
      }
    },

    estimateMacros(name: string): Promise<MacroEstimate> {
      return withRetry(
        generate,
        buildMacroPrompt(name),
        macroEstimateJsonSchema,
        validateMacroEstimate,
      );
    },
  };
}
