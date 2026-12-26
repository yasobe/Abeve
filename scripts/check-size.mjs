// pnpm check:size: fails when the finished build of the app is larger than scripts/budgets.json allows.
// The website is measured in a real browser: e2e/performance.spec.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findOverweight, measureApp } from './lib/size.mjs';

const root = join(import.meta.dirname, '..');
const { app: limits } = JSON.parse(readFileSync(join(root, 'scripts/budgets.json'), 'utf8'));
const sizes = measureApp(join(root, 'apps/mobile/dist'));
for (const [name, limit] of Object.entries(limits)) {
  const percent = Math.round((sizes[name] / limit) * 100);
  console.log(`${name}: ${(sizes[name] / 1e6).toFixed(2)} MB, ${percent}% of the limit`);
}
const problems = findOverweight(sizes, limits);
if (problems.length > 0) {
  console.error(`The app is too large:\n- ${problems.join('\n- ')}`);
  console.error('Remove what was added, or raise the limit in scripts/budgets.json and say why.');
  process.exit(1);
}
