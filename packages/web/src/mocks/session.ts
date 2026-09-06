import { db, type MockUser } from './db';

export const SESSION_COOKIE = 'pw_session';

export function setSessionCookie(sid: string): void {
  document.cookie = `${SESSION_COOKIE}=${sid}; path=/; SameSite=Lax`;
}

export function clearSessionCookie(): void {
  document.cookie = `${SESSION_COOKIE}=; path=/; Max-Age=0; SameSite=Lax`;
}

export function readSessionCookie(): string | null {
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  return match ? (match.split('=')[1] ?? null) : null;
}

export function currentUser(): MockUser | null {
  const sid = readSessionCookie();
  if (!sid) return null;
  return db.getSessionUser(sid) ?? null;
}
