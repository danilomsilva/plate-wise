import { authHandlers } from './auth';
import { healthHandlers } from './health';
import { householdHandlers } from './household';
import { profileHandlers } from './profile';
import { scoresHandlers } from './scores';

// `entriesHandlers` and `backendStubHandlers` are Phase 2 cut-over endpoints —
// served by the real API in dev, and only wired into tests (see src/test/setup.ts).
export const handlers = [
  ...healthHandlers,
  ...authHandlers,
  ...profileHandlers,
  ...scoresHandlers,
  ...householdHandlers,
];
