import type { Slot } from '@platewise/shared';
import { config } from '../config/index.js';
import { buildExtractionPrompt } from './prompt.js';
import { extractionJsonSchema, validateExtraction } from './schema.js';
import { ExtractionError, type ExtractedItem, type LlmProvider } from './types.js';

/** The one network seam — takes a prompt, returns the model's raw text. */
export type GenerateText = (prompt: string) => Promise<string>;

/** Lazily builds the real Gemini call; importing this module makes no request. */
function geminiGenerate(model: string): GenerateText {
  return async (prompt) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: extractionJsonSchema,
        temperature: 0,
      },
    });
    return res.text ?? '';
  };
}

/**
 * Gemini extraction provider. `generate` is injectable so the retry/validation
 * path is testable without touching the API. Retries `LLM_MAX_RETRIES` times on
 * invalid output, then raises `ExtractionError` with the user's text preserved.
 */
export function createGeminiProvider(
  opts: { generate?: GenerateText; model?: string } = {},
): LlmProvider {
  const model = opts.model ?? config.llm.LLM_MODEL;
  const generate = opts.generate ?? geminiGenerate(model);

  return {
    async extract(text: string, slot: Slot): Promise<ExtractedItem[]> {
      const prompt = buildExtractionPrompt(text, slot);
      let lastError: unknown;
      for (let attempt = 0; attempt <= config.llm.LLM_MAX_RETRIES; attempt += 1) {
        try {
          return validateExtraction(await generate(prompt));
        } catch (err) {
          lastError = err;
        }
      }
      throw new ExtractionError(text, { cause: lastError });
    },
  };
}
