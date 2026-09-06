import fp from 'fastify-plugin';
import type { Health } from '@platewise/shared';

/** `GET /health` — liveness, no auth. The client uses it to show API reachability. */
export const healthRoutes = fp(
  (app, _opts, done) => {
    app.get('/health', async (): Promise<Health> => ({ status: 'ok' }));
    done();
  },
  { name: 'health-routes' },
);
