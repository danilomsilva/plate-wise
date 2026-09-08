import fp from 'fastify-plugin';
import { SyncScoreRecomputer, type ScoreRecomputer } from '../scoring/recompute.js';

declare module 'fastify' {
  interface FastifyInstance {
    recomputer: ScoreRecomputer;
  }
}

/** Decorates `app.recomputer` — the synchronous score cascade. */
export const scoringPlugin = fp(
  (app, _opts, done) => {
    app.decorate('recomputer', new SyncScoreRecomputer());
    done();
  },
  { name: 'scoring' },
);
