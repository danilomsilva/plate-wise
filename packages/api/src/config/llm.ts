/**
 * LLM constants. See docs/06-config.md. `LLM_PROVIDER` and `LLM_MODEL` are
 * environment-driven (see CLAUDE.md) with the documented defaults; the rest are
 * fixed until tuned.
 */
export const llm = {
  /** Which provider adapter the extraction service uses. */
  LLM_PROVIDER: process.env.LLM_PROVIDER ?? 'gemini',
  /** Model used for extraction and for macro fallback. Lite tier — the free
   *  quota is small, so the cheapest capable model is the default. */
  LLM_MODEL: process.env.LLM_MODEL ?? 'gemini-2.5-flash-lite',
  /** Re-attempts on a malformed extraction response before a clean error is returned. */
  LLM_MAX_RETRIES: 1,
  /** Current extraction prompt version; written onto every entry. */
  PROMPT_VERSION: 'v1',
} as const;
