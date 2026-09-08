import { authHandlers } from './auth';
import { healthHandlers } from './health';
import { profileHandlers } from './profile';

// entries / scores / household / backend-stubs are Phase 2 cut-over endpoints —
// served by the real API in dev, wired into tests only (see src/test/setup.ts).
export const handlers = [...healthHandlers, ...authHandlers, ...profileHandlers];
