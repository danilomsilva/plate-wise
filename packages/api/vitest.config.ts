import { defineConfig } from 'vitest/config';

// Integration tests read DATABASE_URL / APP_ENV from the repo-root .env.test
// locally; CI sets them in the environment and has no file.
try {
  process.loadEnvFile('../../.env.test');
} catch {
  // no file — use the process environment as-is
}

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // argon2 + a migrated Postgres per file: keep the run serial and unhurried.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
