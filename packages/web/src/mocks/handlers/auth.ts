import { http, HttpResponse } from 'msw';
import type { ApiError, ResetBody, ResetConfirmBody } from '@platewise/shared';

const noContent = () => new HttpResponse(null, { status: 204 });

const error = (status: number, code: string, message: string) =>
  HttpResponse.json<ApiError>({ error: { code, message } }, { status });

// signup / login / logout are served by the real API (B1). Password reset lands in B8.
export const authHandlers = [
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
