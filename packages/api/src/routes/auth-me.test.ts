import { eq } from 'drizzle-orm';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { db } from '../db/index.js';
import { sessions } from '../db/schema.js';
import { closeTestDb, resetTestDb, setupTestDb } from '../test/db.js';

let app: FastifyInstance;

type Json = Record<string, unknown>;

beforeAll(async () => {
  await setupTestDb();
  app = buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await closeTestDb();
});

beforeEach(resetTestDb);

const creds = { email: 'Sam@Example.com', password: 'hunter2hunter2' };

function sessionCookie(res: LightMyRequestResponse): string | undefined {
  return res.cookies.find((c) => c.name === 'pw_session')?.value;
}

const signup = (body: Json = creds): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/auth/signup', payload: body });

describe('POST /auth/signup', () => {
  it('creates the account and starts a session', async () => {
    const res = await signup();
    expect(res.statusCode).toBe(201);
    const sid = sessionCookie(res);
    expect(sid).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('rejects a duplicate email (case-insensitive) with 409 email_taken', async () => {
    await signup();
    const res = await signup({ email: 'sam@example.com', password: 'another-password' });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('email_taken');
  });

  it('rejects a short password with 400', async () => {
    const res = await signup({ email: 'x@y.com', password: 'short' });
    expect(res.statusCode).toBe(400);
  });

  it('never echoes the password or its hash', async () => {
    const res = await signup();
    expect(res.body).not.toContain(creds.password);
    expect(res.body.toLowerCase()).not.toContain('argon2');
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    await signup();
  });

  it('returns 204 + a fresh session cookie for correct credentials', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: creds });
    expect(res.statusCode).toBe(204);
    expect(sessionCookie(res)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('returns 401 invalid_credentials for a wrong password', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { ...creds, password: 'wrong-password' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('invalid_credentials');
  });

  it('returns 401 for an unknown email', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'nobody@example.com', password: 'hunter2hunter2' },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('clears the cookie and drops the session', async () => {
    const sid = sessionCookie(await signup());
    const res = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { cookie: `pw_session=${sid}` },
    });
    expect(res.statusCode).toBe(204);
    // the cleared cookie comes back empty / expired
    expect(res.cookies.find((c) => c.name === 'pw_session')?.value).toBe('');

    // the session row is gone
    const rows = await db.select().from(sessions).where(eq(sessions.id, sid!));
    expect(rows).toHaveLength(0);
  });
});
