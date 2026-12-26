// Real commits and pushes, in a temporary repository with a temporary remote.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const root = join(import.meta.dirname, '..');
let folder;
let repo;

// Without the variables git sets when this test itself runs inside a git hook.
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);
const git = (...args) =>
  spawnSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], {
    cwd: repo,
    env: cleanEnv,
    encoding: 'utf8',
  });

before(() => {
  folder = mkdtempSync(join(tmpdir(), 'git-hooks-'));
  repo = join(folder, 'repo');
  for (const path of ['.githooks', 'scripts', 'supabase/migrations']) {
    cpSync(join(root, path), join(repo, path), { recursive: true });
  }
  git('init', '-q', '-b', 'claude/work');
  spawnSync('git', ['init', '-q', '--bare', join(folder, 'remote.git')], { env: cleanEnv });
  git('remote', 'add', 'origin', join(folder, 'remote.git'));
  assert.equal(
    spawnSync(process.execPath, ['scripts/install-git-hooks.mjs'], { cwd: repo, env: cleanEnv })
      .status,
    0,
  );
  git('add', '-A');
  assert.equal(git('commit', '-qm', 'start').status, 0);
});
after(() => rmSync(folder, { recursive: true }));

test('commit with a secret is refused, and the secret is not printed', () => {
  const fakeKey = 'sb_' + 'secret_a1B2c3D4e5F6g7H8i9J0';
  writeFileSync(join(repo, 'config.ts'), `export const key = '${fakeKey}';\n`);
  git('add', 'config.ts');
  const { status, stderr } = git('commit', '-m', 'add key');
  assert.notEqual(status, 0);
  assert.match(stderr, /config\.ts:1: Supabase secret key/);
  assert.ok(!stderr.includes(fakeKey));
  git('rm', '-qf', 'config.ts');
});

test('commit of an environment file is refused', () => {
  writeFileSync(join(repo, '.env'), 'NAME=value\n');
  git('add', '-f', '.env');
  assert.notEqual(git('commit', '-m', 'add env').status, 0);
  git('rm', '-qf', '.env');
});

test('push to the main branch is refused', () => {
  for (const branch of ['main', 'claude/tick-futures-app']) {
    const { status, stderr } = git('push', 'origin', `HEAD:refs/heads/${branch}`);
    assert.notEqual(status, 0);
    assert.match(stderr, /changes only through a pull request/);
  }
});

test('ordinary commit and push work', () => {
  writeFileSync(join(repo, 'notes.txt'), 'hello\n');
  git('add', 'notes.txt');
  assert.equal(git('commit', '-qm', 'add notes').status, 0);
  const { status, stderr } = git('push', 'origin', 'claude/work');
  assert.equal(status, 0, stderr);
});
