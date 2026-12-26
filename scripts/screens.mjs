// pnpm screens <package>: takes a picture of every screen while the browser tests run, into
// e2e/screens/<package>. Needs Docker, like pnpm check:stack. Only sample data is in the pictures.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const [name = ''] = process.argv.slice(2);
if (!/^\d{2}$/.test(name)) {
  console.error('Which package? For example: pnpm screens 09');
  process.exit(1);
}
const folder = `e2e/screens/${name}`;
mkdirSync(folder, { recursive: true });
const { status } = spawnSync('node', ['scripts/verify.mjs', 'build', 'stack'], {
  stdio: 'inherit',
  env: { ...process.env, SCREENS_FOLDER: folder },
});
process.exit(status ?? 1);
