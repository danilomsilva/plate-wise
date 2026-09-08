import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// Runs right after `vite build`. Two jobs:
//  1. Delete the MSW service-worker stub. `msw init` generates it into public/
//     for dev; it must never ship. It is never registered in production
//     (see src/main.tsx, which only imports the mocks under import.meta.env.DEV).
//  2. Fail the build if any JS chunk still references MSW.

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

const stub = join(dist, 'mockServiceWorker.js');
if (existsSync(stub)) rmSync(stub);

const forbidden = /\bmsw\b|setupWorker|onUnhandledRequest|mockServiceWorker|backendStubHandlers/i;
const assets = join(dist, 'assets');
const offenders = readdirSync(assets)
  .filter((f) => f.endsWith('.js'))
  .filter((f) => forbidden.test(readFileSync(join(assets, f), 'utf8')));

if (offenders.length > 0) {
  console.error(`MSW artefacts found in the production bundle: ${offenders.join(', ')}`);
  process.exit(1);
}

console.log('prod bundle OK — no MSW artefacts, service-worker stub removed');
