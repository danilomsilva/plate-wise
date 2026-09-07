import fp from 'fastify-plugin';
import type { FastifyReply, FastifyRequest } from 'fastify';

// `request.user` is attached by the auth guard in B1; until then it is absent.
type MaybeAuthed = FastifyRequest & { user?: { id: string } };

/**
 * One structured line per request: method, path, status, user id. Never the
 * body or headers — see docs/14-security-privacy.md. Fastify's built-in request
 * logging is turned off (`disableRequestLogging`) so this is the only such line.
 */
export const requestLog = fp(
  (app, _opts, done) => {
    app.addHook('onResponse', (request: FastifyRequest, reply: FastifyReply, hookDone) => {
      request.log.info(
        {
          method: request.method,
          path: request.url,
          status: reply.statusCode,
          userId: (request as MaybeAuthed).user?.id ?? null,
        },
        'request',
      );
      hookDone();
    });
    done();
  },
  { name: 'request-log' },
);
