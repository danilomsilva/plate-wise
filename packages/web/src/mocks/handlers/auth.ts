import { http, HttpResponse } from 'msw';
import type {
  ApiError,
  LoginBody,
  ResetBody,
  ResetConfirmBody,
  SignupBody,
} from '@platewise/shared';
import { db } from '../db';
import { clearSessionCookie, readSessionCookie, setSessionCookie } from '../session';

const noContent = () => new HttpResponse(null, { status: 204 });

const error = (status: number, code: string, message: string) =>
  HttpResponse.json<ApiError>({ error: { code, message } }, { status });

export const authHandlers = [
  http.post('/api/auth/signup', async ({ request }) => {
    const { email, password } = (await request.json()) as SignupBody;
    if (db.findUser(email)) {
      return error(409, 'email_taken', 'An account with that email already exists.');
    }
    const user = db.createUser(email, password);
    setSessionCookie(db.createSession(user.profile.id));
    return new HttpResponse(null, { status: 201 });
  }),

  http.post('/api/auth/login', async ({ request }) => {
    const { email, password } = (await request.json()) as LoginBody;
    const user = db.findUser(email);
    if (!user || user.password !== password) {
      return error(401, 'invalid_credentials', 'Email or password is incorrect.');
    }
    setSessionCookie(db.createSession(user.profile.id));
    return noContent();
  }),

  http.post('/api/auth/logout', () => {
    const sid = readSessionCookie();
    if (sid) db.deleteSession(sid);
    clearSessionCookie();
    return noContent();
  }),

  http.post('/api/auth/reset', async ({ request }) => {
    (await request.json()) as ResetBody;
    return noContent();
  }),

  http.post('/api/auth/reset/confirm', async ({ request }) => {
    const { token } = (await request.json()) as ResetConfirmBody;
    if (!token) return error(400, 'invalid_token', 'The reset link is invalid or has expired.');
    return noContent();
  }),
];
