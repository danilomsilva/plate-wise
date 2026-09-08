import rateLimit from '@fastify/rate-limit';
import Fastify, { LogController, type FastifyInstance, type FastifyRequest } from 'fastify';
import type { LlmProvider } from './llm/types.js';
import type { NutritionSource } from './nutrition/types.js';
import { errorEnvelope } from './plugins/errors.js';
import { llmPlugin } from './plugins/llm.js';
import { nutritionPlugin } from './plugins/nutrition.js';
import { requestLog } from './plugins/request-log.js';
import { scoringPlugin } from './plugins/scoring.js';
import { sessionPlugin } from './plugins/session.js';
import { authRoutes } from './routes/auth.js';
import { entriesRoutes } from './routes/entries.js';
import { healthRoutes } from './routes/health.js';
import { householdRoutes } from './routes/household.js';
import { meRoutes } from './routes/me.js';
import { scoresRoutes } from './routes/scores.js';

export interface BuildAppOptions {
  /** Inject a stub LLM provider in tests; defaults to the one from config. */
  llm?: LlmProvider;
  /** Inject stub nutrition sources in tests; default to the real HTTP clients. */
  off?: NutritionSource;
  usda?: NutritionSource;
}

/**
 * Builds a configured Fastify instance without starting it — `server.ts` calls
 * `listen`, tests build an instance and drive it with `inject`.
 */
export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  // Suppress Fastify's built-in "incoming request" / "request completed" lines —
  // the `request-log` plugin emits the single line we want instead.
  const app = Fastify({
    logger: true,
    logController: new LogController({ disableRequestLogging: true }),
  });

  app.register(errorEnvelope);
  app.register(requestLog);
  app.register(sessionPlugin);
  // Opt-in per route; keyed by session when authenticated, else by IP.
  app.register(rateLimit, {
    global: false,
    keyGenerator: (req: FastifyRequest) => req.user?.id ?? req.ip,
  });
  app.register(llmPlugin, { provider: options.llm });
  app.register(nutritionPlugin, { off: options.off, usda: options.usda });
  app.register(scoringPlugin);
  app.register(healthRoutes);
  app.register(authRoutes);
  app.register(meRoutes);
  app.register(entriesRoutes);
  app.register(scoresRoutes);
  app.register(householdRoutes);

  return app;
}
