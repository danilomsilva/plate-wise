import Fastify, { LogController, type FastifyInstance } from 'fastify';
import { errorEnvelope } from './plugins/errors.js';
import { requestLog } from './plugins/request-log.js';
import { sessionPlugin } from './plugins/session.js';
import { authRoutes } from './routes/auth.js';
import { healthRoutes } from './routes/health.js';
import { meRoutes } from './routes/me.js';

/**
 * Builds a configured Fastify instance without starting it — `server.ts` calls
 * `listen`, tests build an instance and drive it with `inject`.
 */
export function buildApp(): FastifyInstance {
  // Suppress Fastify's built-in "incoming request" / "request completed" lines —
  // the `request-log` plugin emits the single line we want instead.
  const app = Fastify({
    logger: true,
    logController: new LogController({ disableRequestLogging: true }),
  });

  app.register(errorEnvelope);
  app.register(requestLog);
  app.register(sessionPlugin);
  app.register(healthRoutes);
  app.register(authRoutes);
  app.register(meRoutes);

  return app;
}
