import { defineConfig } from 'drizzle-kit';

// npm scripts run with cwd = packages/api, so this resolves the repo-root .env.
// CI and production have no file and fall through to the process environment.
try {
  process.loadEnvFile('../../.env');
} catch {
  // no .env file — use the process environment as-is
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  casing: 'snake_case',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
