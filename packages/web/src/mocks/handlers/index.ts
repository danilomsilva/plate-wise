import { authHandlers } from './auth';
import { healthHandlers } from './health';
import { householdHandlers } from './household';
import { profileHandlers } from './profile';

// `entriesHandlers`, `scoresHandlers` and `backendStubHandlers` are Phase 2
// cut-over endpoints — served by the real API in dev, wired into tests only
// (see src/test/setup.ts).
export const handlers = [
  ...healthHandlers,
  ...authHandlers,
  ...profileHandlers,
  ...householdHandlers,
];
