/**
 * Authentication constants. See docs/06-config.md.
 */
export const auth = {
  /** Session lifetime from creation, in days. Also the cookie `Max-Age`. */
  SESSION_TTL_DAYS: 30,

  /**
   * Minimum staleness before a request rewrites its session's `last_seen_at`.
   * The value has no product meaning, so it does not need a write per request.
   */
  SESSION_LAST_SEEN_THROTTLE_MINUTES: 5,

  /** argon2id parameters (OWASP low-memory profile). `memoryCost` is in KiB. */
  ARGON2: {
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  },

  /** Password-reset token lifetime. Single-use; issued only if the email exists. */
  RESET_TOKEN_TTL_MINUTES: 60,

  /** `POST /entries/parse` calls allowed per session per minute. */
  PARSE_RATE_PER_MINUTE: 20,
} as const;
