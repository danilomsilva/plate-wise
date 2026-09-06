import Fastify, { type FastifyInstance } from 'fastify';
import { errorEnvelope } from './plugins/errors.js';
import { healthRoutes } from './routes/health.js';

/**
 * Builds a configured Fastify instance without starting it — `server.ts` calls
 * `listen`, tests build an instance and drive it with `inject`.
 */
export function buildApp(): FastifyInstance {
  const app = Fastify({ logger: true });

  app.register(errorEnvelope);
  app.register(healthRoutes);

  return app;
}
