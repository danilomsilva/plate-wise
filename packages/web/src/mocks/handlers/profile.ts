import { http, HttpResponse, type PathParams } from 'msw';
import type { ApiError } from '@platewise/shared';
import { db } from '../db';
import { clearSessionCookie, currentUser, readSessionCookie } from '../session';

const unauthorized = () =>
  HttpResponse.json<ApiError>(
    { error: { code: 'unauthenticated', message: 'Sign in to continue.' } },
    { status: 401 },
  );

// GET / PATCH /me are served by the real API (B1). Account deletion lands in B8.
export const profileHandlers = [
  http.delete<PathParams, never, ApiError | undefined>('/api/me', () => {
    const user = currentUser();
    if (!user) return unauthorized();
    const userId = user.profile.id;

    for (const [key, u] of db.users) if (u.profile.id === userId) db.users.delete(key);
    for (const [sid, uid] of db.sessions) if (uid === userId) db.sessions.delete(sid);
    for (const [id, entry] of db.entries) if (entry.user_id === userId) db.entries.delete(id);
    for (const h of db.households.values()) {
      const before = h.members.length;
      h.members = h.members.filter((m) => m.user_id !== userId);
      if (h.members.length === 0) db.households.delete(h.id);
      else if (before !== h.members.length && h.owner_user_id === userId) {
        const oldest = [...h.members].sort((a, b) => a.joined_at.localeCompare(b.joined_at))[0];
        if (oldest) h.owner_user_id = oldest.user_id;
      }
    }

    const sid = readSessionCookie();
    if (sid) db.sessions.delete(sid);
    clearSessionCookie();
    return new HttpResponse(null, { status: 204 });
  }),
];
