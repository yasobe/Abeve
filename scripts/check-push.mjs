// Git runs this before every push (.githooks/pre-push). It is the local stand-in for branch protection
// on GitHub, which only the repository owner can turn on. See docs/HUMAN-TASKS.md.
import { readFileSync } from 'node:fs';
import { PROTECTED_BRANCHES } from './lib/protected-branches.mjs';

// Git sends one line per branch: <local ref> <local sha> <remote ref> <remote sha>
const blocked = readFileSync(0, 'utf8')
  .split('\n')
  .map((line) => line.split(' ')[2]?.replace(/^refs\/heads\//, ''))
  .filter((branch) => PROTECTED_BRANCHES.has(branch));

if (blocked.length > 0) {
  console.error(`Push blocked: ${blocked.join(', ')} changes only through a pull request.`);
  console.error('Push another branch and open a pull request.');
  process.exit(1);
}
