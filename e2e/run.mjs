// Runs the E2E suites against dist/ (build first: `npm run test:e2e` does both).
// Options: ONLY="part of a test name"  DEBUG=1 (screenshots on failure)  PW_CHANNEL=chromium
import { existsSync } from 'node:fs';
import { runSuites } from './harness.mjs';
import about from './about.spec.mjs';
import admin from './admin.spec.mjs';
import auth from './auth.spec.mjs';
import reports from './reports.spec.mjs';

if (!existsSync(new URL('../dist/shar3na/browser/index.html', import.meta.url))) {
  console.error('No build found. Run `npm run build` first (or `npm run test:e2e`).');
  process.exit(1);
}

const ok = await runSuites([
  ['Authentication & authorization', auth],
  ['Reports', reports],
  ['Admin', admin],
  ['About the project', about],
]);
process.exit(ok ? 0 : 1);
