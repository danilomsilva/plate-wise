/**
 * Authentication constants. See docs/06-config.md.
 */
export const auth = {
  /** Session lifetime from creation, in days. Also the cookie `Max-Age`. */
  SESSION_TTL_DAYS: 30,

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
