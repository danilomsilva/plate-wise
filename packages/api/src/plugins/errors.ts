import fp from 'fastify-plugin';
import * as Sentry from '@sentry/node';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import type { ApiError } from '@platewise/shared';

const CODE_BY_STATUS: Record<number, string> = {
  400: 'bad_request',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
};

// A lowercase snake_case token — our own domain codes, as opposed to Fastify's
// internal `FST_ERR_*` codes.
const APP_CODE = /^[a-z][a-z0-9_]*$/;

/**
 * Serialises every error — thrown, validation, or unmatched route — as the one
 * shape the contract promises: `{ error: { code, message, details? } }`.
 */
export const errorEnvelope = fp(
  (app, _opts, done) => {
    app.setErrorHandler((error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
      const status = error.validation ? 400 : (error.statusCode ?? 500);
      if (status >= 500) {
        request.log.error(error);
        Sentry.captureException(error); // no-op when Sentry was not initialised
      }

      const code = error.validation
        ? 'bad_request'
        : error.code && APP_CODE.test(error.code)
          ? error.code
          : (CODE_BY_STATUS[status] ?? 'internal_error');

      // Structured detail is exposed only on client errors — never on a 5xx.
      const details =
        status >= 500 ? undefined : (error.validation ?? (error as { details?: unknown }).details);

      const body: ApiError = {
        error: {
          code,
          message: status >= 500 ? 'Something went wrong.' : error.message,
          ...(details !== undefined ? { details } : {}),
        },
      };
      reply.status(status).send(body);
    });

    app.setNotFoundHandler((request: FastifyRequest, reply: FastifyReply) => {
      const body: ApiError = {
        error: {
          code: 'not_found',
          message: `Route ${request.method} ${request.url} not found.`,
        },
      };
      reply.status(404).send(body);
    });

    done();
  },
  { name: 'error-envelope' },
);
