import { config } from '../config/index.js';
import { createGeminiProvider } from './gemini.js';
import type { LlmProvider } from './types.js';

export type { ExtractedItem, LlmProvider } from './types.js';
export { ExtractionError } from './types.js';

/** Pick the provider named by `LLM_PROVIDER`. Construction makes no network call. */
export function selectLlmProvider(): LlmProvider {
  switch (config.llm.LLM_PROVIDER) {
    case 'gemini':
      return createGeminiProvider();
    default:
      throw new Error(`unknown LLM_PROVIDER: ${config.llm.LLM_PROVIDER}`);
  }
}
