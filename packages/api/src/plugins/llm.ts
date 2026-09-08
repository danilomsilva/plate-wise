import fp from 'fastify-plugin';
import { selectLlmProvider } from '../llm/index.js';
import type { LlmProvider } from '../llm/types.js';

declare module 'fastify' {
  interface FastifyInstance {
    llm: LlmProvider;
  }
}

/** Decorates `app.llm`. Tests pass `{ provider }` to inject a stub. */
export const llmPlugin = fp(
  (app, opts: { provider?: LlmProvider }, done) => {
    app.decorate('llm', opts.provider ?? selectLlmProvider());
    done();
  },
  { name: 'llm' },
);
