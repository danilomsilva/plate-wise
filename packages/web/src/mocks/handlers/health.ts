import { http, HttpResponse } from 'msw';
import type { Health } from '@platewise/shared';

export const healthHandlers = [
  http.get('/api/health', () => HttpResponse.json<Health>({ status: 'ok' })),
];
