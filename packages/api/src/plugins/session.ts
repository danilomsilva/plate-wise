import cookie from '@fastify/cookie';
import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { config } from '../config/index.js';
import { db } from '../db/index.js';
import { sessions } from '../db/schema.js';

export const SESSION_COOKIE = 'pw_session';

const TTL_MS = config.auth.SESSION_TTL_DAYS * 86_400_000;
// Only rewrite `last_seen_at` when it is at least this stale — a request-rate
// value with no product meaning does not need per-request write amplification.
const LAST_SEEN_THROTTLE_MS = config.auth.SESSION_LAST_SEEN_THROTTLE_MINUTES * 60_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// `Secure` breaks the cookie over plain http on localhost — off for dev/test only.
const APP_ENV = process.env.APP_ENV ?? 'dev';
const SECURE = APP_ENV !== 'dev' && APP_ENV !== 'test';

declare module 'fastify' {
  interface FastifyRequest {
    user: { id: string } | null;
  }
}

/** Insert a session row, TTL from config. */
export async function createSession(userId: string): Promise<{ id: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + TTL_MS);
  const [row] = await db
    .insert(sessions)
    .values({ userId, expiresAt })
    .returning({ id: sessions.id });
  return { id: row!.id, expiresAt };
}

export async function destroySession(id: string): Promise<void> {
  if (!UUID_RE.test(id)) return;
  await db.delete(sessions).where(eq(sessions.id, id));
}

export function setSessionCookie(reply: FastifyReply, id: string, expiresAt: Date): void {
  reply.setCookie(SESSION_COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: SECURE,
    path: '/',
    expires: expiresAt,
    maxAge: config.auth.SESSION_TTL_DAYS * 86_400,
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE, { path: '/' });
}

/** preHandler for protected routes. */
export async function requireAuth(request: FastifyRequest): Promise<void> {
  if (!request.user) {
    throw Object.assign(new Error('Sign in to continue.'), {
      statusCode: 401,
      code: 'unauthenticated',
    });
  }
}

/**
 * Cookie parsing + session resolution. Every request gets `request.user`:
 * `{ id }` when the cookie carries a live session, `null` otherwise.
 */
export const sessionPlugin = fp(
  async (app) => {
    await app.register(cookie);
    app.decorateRequest('user', null);

    app.addHook('onRequest', async (request) => {
      const sid = request.cookies[SESSION_COOKIE];
      if (!sid || !UUID_RE.test(sid)) return;

      const [row] = await db
        .select({
          userId: sessions.userId,
          expiresAt: sessions.expiresAt,
          lastSeenAt: sessions.lastSeenAt,
        })
        .from(sessions)
        .where(eq(sessions.id, sid))
        .limit(1);
      if (!row || row.expiresAt.getTime() <= Date.now()) return;

      request.user = { id: row.userId };
      if (Date.now() - row.lastSeenAt.getTime() >= LAST_SEEN_THROTTLE_MS) {
        await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, sid));
      }
    });
  },
  { name: 'session' },
);
