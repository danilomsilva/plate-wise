import { eq } from 'drizzle-orm';
import fp from 'fastify-plugin';
import type { LoginBody, SignupBody } from '@platewise/shared';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import {
  clearSessionCookie,
  createSession,
  destroySession,
  SESSION_COOKIE,
  setSessionCookie,
} from '../plugins/session.js';

// Matches the client's EMAIL_RE (packages/web/src/lib/validation.ts); no ajv-formats dependency.
const credentialsSchema = {
  type: 'object',
  required: ['email', 'password'],
  additionalProperties: false,
  properties: {
    email: { type: 'string', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$', maxLength: 254 },
    password: { type: 'string', minLength: 8, maxLength: 200 },
  },
} as const;

function isUniqueViolation(err: unknown): boolean {
  const code = (err as { code?: string; cause?: { code?: string } })?.code;
  const causeCode = (err as { cause?: { code?: string } })?.cause?.code;
  return code === '23505' || causeCode === '23505';
}

const emailTaken = () =>
  Object.assign(new Error('An account with that email already exists.'), {
    statusCode: 409,
    code: 'email_taken',
  });

/** `/auth/*` — no session required. Mirrors packages/web/src/mocks/handlers/auth.ts. */
export const authRoutes = fp(
  (app, _opts, done) => {
    app.post<{ Body: SignupBody }>(
      '/auth/signup',
      { schema: { body: credentialsSchema } },
      async (request, reply) => {
        const email = request.body.email.trim().toLowerCase();
        const passwordHash = await hashPassword(request.body.password);

        const existing = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        if (existing.length > 0) throw emailTaken();

        let userId: string;
        try {
          const [row] = await db
            .insert(users)
            .values({ email, passwordHash })
            .returning({ id: users.id });
          userId = row!.id;
        } catch (err) {
          if (isUniqueViolation(err)) throw emailTaken();
          throw err;
        }

        const session = await createSession(userId);
        setSessionCookie(reply, session.id, session.expiresAt);
        return reply.code(201).send();
      },
    );

    app.post<{ Body: LoginBody }>(
      '/auth/login',
      { schema: { body: credentialsSchema } },
      async (request, reply) => {
        const email = request.body.email.trim().toLowerCase();
        const [user] = await db
          .select({ id: users.id, passwordHash: users.passwordHash })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);

        if (!user || !(await verifyPassword(user.passwordHash, request.body.password))) {
          throw Object.assign(new Error('Email or password is incorrect.'), {
            statusCode: 401,
            code: 'invalid_credentials',
          });
        }

        const session = await createSession(user.id);
        setSessionCookie(reply, session.id, session.expiresAt);
        return reply.code(204).send();
      },
    );

    app.post('/auth/logout', async (request, reply) => {
      const sid = request.cookies[SESSION_COOKIE];
      if (sid) await destroySession(sid);
      clearSessionCookie(reply);
      return reply.code(204).send();
    });

    done();
  },
  { name: 'auth-routes' },
);
