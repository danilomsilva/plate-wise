import fp from 'fastify-plugin';
import type { ParseRequest, ParseResponse } from '@platewise/shared';
import { requireAuth } from '../plugins/session.js';

const parseBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['slot', 'text'],
  properties: {
    slot: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
    text: { type: 'string', minLength: 1, maxLength: 2000 },
  },
} as const;

/** `POST /entries/parse` — extract, then resolve. Never touches the entries tables. */
export const entriesRoutes = fp(
  (app, _opts, done) => {
    app.post(
      '/entries/parse',
      { schema: { body: parseBodySchema }, preHandler: requireAuth },
      async (request): Promise<ParseResponse> => {
        const { slot, text } = request.body as ParseRequest;
        const extracted = await app.llm.extract(text, slot);
        const items = await Promise.all(extracted.map((item) => app.nutrition.resolveItem(item)));
        return { items };
      },
    );
    done();
  },
  { name: 'entries-routes', dependencies: ['llm', 'nutrition'] },
);
