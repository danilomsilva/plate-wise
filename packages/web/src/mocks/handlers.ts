import { http, HttpResponse } from 'msw';
import type { Health } from '@platewise/shared';

export const handlers = [
  http.get('/api/health', () => HttpResponse.json<Health>({ status: 'ok' })),
];
