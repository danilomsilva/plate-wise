import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { cleanup } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { handlers } from '../mocks/handlers';
import { authHandlers } from '../mocks/handlers/auth';
import { backendStubHandlers } from '../mocks/handlers/backend-stubs';
import { entriesHandlers } from '../mocks/handlers/entries';
import { householdHandlers } from '../mocks/handlers/household';
import { profileHandlers } from '../mocks/handlers/profile';
import { scoresHandlers } from '../mocks/handlers/scores';

// The app calls fetch('/api/...') with a root-relative URL. Node's fetch needs
// an absolute URL, so resolve relative paths against a fixed origin before they
// reach MSW's interceptor.
const realFetch = globalThis.fetch;
globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  if (typeof input === 'string' && input.startsWith('/')) {
    return realFetch(`http://localhost${input}`, init);
  }
  return realFetch(input, init);
}) as typeof fetch;

// backend-stub + entries handlers cover the endpoints Phase 2 has moved to the
// real API, so the Phase 1 frontend tests still have a fake backend.
export const server = setupServer(
  ...handlers,
  ...authHandlers,
  ...profileHandlers,
  ...backendStubHandlers,
  ...entriesHandlers,
  ...scoresHandlers,
  ...householdHandlers,
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  document.cookie = 'pw_session=; path=/; Max-Age=0';
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
});
afterAll(() => server.close());
