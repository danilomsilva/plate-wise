import { healthHandlers } from './health';

// Everything else is a Phase 2 cut-over endpoint — served by the real API in
// dev, wired into tests only (see src/test/setup.ts). `/health` still MSW-mocks
// in dev so the reachability check works without the API running.
export const handlers = [...healthHandlers];
