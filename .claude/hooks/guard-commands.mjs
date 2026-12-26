// Before a shell command: no production deploys, no database deletion, no reading of secret files,
// no merging. It reduces mistakes, it does not stop someone who wants to get around it. The real
// boundary is that production credentials are not on this machine.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { MIGRATIONS_DIR, readApplied } from '../../scripts/lib/migrations.mjs';
import { PROTECTED_BRANCHES } from '../../scripts/lib/protected-branches.mjs';
import { findSecrets, isSecretFile } from '../../scripts/lib/secrets.mjs';
import { parseCommands } from '../../scripts/lib/shell.mjs';
import { block, readInput, root } from './lib.mjs';

const DEPLOY =
  'only the user deploys to production. Prepare it, and write the steps in docs/HUMAN-TASKS.md';
const DELETE = 'this deletes or changes remote data. Only the user may do it';
const SECRETS = 'only the user handles secrets';
const MERGE =
  'only the user merges or changes the main branch. Push a branch and open a pull request';
const SKIP_CHECKS = 'the local checks must run. Fix the problem instead of skipping them';
const APPLIED = 'this may change a migration that already ran. Write a new migration instead';

const { tool_name: tool, tool_input: input, cwd = root } = readInput();
const refuse = (reason) => block(`Blocked: ${reason}.`);

// --- Reading a command ---

const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'while', 'until', 'do', '!', '{', '}']);
const WRAPPERS = new Set([
  ...['sudo', 'env', 'command', 'exec', 'nohup', 'time', 'timeout', 'xargs', 'nice', 'docker'],
  ...['npx', 'bunx', 'pnpx', 'pnpm', 'npm', 'yarn', 'bun', 'corepack', 'dotenv'],
]);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const INTERPRETERS = new Set(['node', 'python', 'python3', 'perl', 'ruby', 'deno', 'tsx']);

const programName = (word) => {
  const name = (word.split('/').at(-1) ?? '').replace(/(?<=.)@[\w.^~-]+$/, '');
  return { 'eas-cli': 'eas', vc: 'vercel' }[name] ?? name;
};

/** Skips keywords, `NAME=value` and wrappers such as `npx`, until the program that really runs. */
function findProgram(words) {
  let rest = words;
  for (;;) {
    const [first = ''] = rest;
    if (KEYWORDS.has(first) || /^\w+=/.test(first)) {
      rest = rest.slice(1);
    } else if (WRAPPERS.has(programName(first))) {
      const known = rest.findIndex((word) => {
        const name = programName(word);
        return Object.hasOwn(RULES, name) || SHELLS.has(name) || name === 'psql';
      });
      if (known > 0) {
        rest = rest.slice(known);
      } else {
        const next = rest.findIndex(
          (word, i) => i > 0 && !/^(?:-|\d|(?:exec|dlx|run)$)/.test(word),
        );
        if (next === -1) return { program: programName(first), args: rest.slice(1) };
        rest = rest.slice(next);
      }
    } else {
      return { program: programName(first), args: rest.slice(1) };
    }
  }
}

// Options that take a value, and may stand before the subcommand: `git -C folder push`.
const VALUE_OPTIONS = {
  git: ['-C', '-c', '--git-dir', '--work-tree', '--namespace'],
  gh: ['-R', '--repo', '--hostname'],
  vercel: [
    '--cwd',
    '--scope',
    '-S',
    '--token',
    '-t',
    '--local-config',
    '-A',
    '--global-config',
    '-Q',
  ],
  supabase: ['--workdir', '--profile', '--network-id', '--output', '-o'],
};

/** The words that are not options: the subcommand and its targets. */
function positionals(program, args) {
  const withValue = VALUE_OPTIONS[program] ?? [];
  return args.filter((arg, i) => !arg.startsWith('-') && !withValue.includes(args[i - 1]));
}
const has = (args, ...names) => args.some((arg) => names.includes(arg.split('=')[0]));
/** The value of an option, written as `--name value` or `--name=value`. */
function option(args, ...names) {
  for (const [i, arg] of args.entries()) {
    const [name, ...rest] = arg.split('=');
    if (names.includes(name)) return rest.length > 0 ? rest.join('=') : (args[i + 1] ?? '');
  }
  return undefined;
}

// --- What each tool may not do ---

const SAFE_TARGETS = new Set(['development', 'preview', 'staging']);
/** True only if a target is named, and every named target is safe. */
const isSafe = (...targets) => {
  const named = targets.filter((target) => target !== undefined);
  return named.length > 0 && named.every((target) => SAFE_TARGETS.has(target));
};

const MESSAGE_OPTIONS = /^(?:-[a-zA-Z]*m|--message|--body|-b|--title|-t)$/;

const RULES = {
  eas(args, [command = '', target]) {
    if (/:delete$/.test(command)) return DELETE;
    if (/^(?:env:|credentials)/.test(command)) return SECRETS;
    if (command === 'submit' || has(args, '--auto-submit', '--auto-submit-with-profile'))
      return DEPLOY;
    // Without a profile, `eas build` uses the production one.
    if (command === 'build' && !isSafe(option(args, '--profile', '-e'))) return DEPLOY;
    if (/^update(?::(?!list$|view$|insights$|configure$)|$)/.test(command)) {
      const targets = [
        option(args, '--branch'),
        option(args, '--channel'),
        option(args, '--environment'),
      ];
      if (!isSafe(...targets)) return DEPLOY;
    }
    if (/^channel:(?!list$|view$|create$|insights$)/.test(command) && !isSafe(target))
      return DEPLOY;
    if (command === 'deploy' && has(args, '--prod', '--production', '--alias')) return DEPLOY;
    return null;
  },

  vercel(args, [command = '', action = '']) {
    // These only show things, or build on this machine. Production logs are safe to read.
    if (/^(?:logs?|ls|list|inspect|build)$/.test(command)) return null;
    if (command === 'alias' && /^(?:ls|list)$/.test(action)) return null;
    if (command === 'pull' || (command === 'env' && !/^(?:ls|list)$/.test(action))) return SECRETS;
    if (/^(?:rm|remove)$/.test(command)) return DELETE;
    if (/^projects?$/.test(command) && /^(?:rm|remove)$/.test(action)) return DELETE;
    if (/^(?:promote|rollback|redeploy|alias|rolling-release|rr)$/.test(command)) return DEPLOY;
    if (has(args, '--prod', '--production')) return DEPLOY;
    if ([option(args, '--target'), option(args, '--environment')].includes('production'))
      return DEPLOY;
    return null;
  },

  supabase(args, [group = '', action = '']) {
    const command = `${group === 'migrations' ? 'migration' : group} ${action}`;
    if (/^(?:projects|branches) (?:delete|pause)$|^backups restore$/.test(command)) return DELETE;
    if (command === 'projects api-keys' || group === 'secrets') return SECRETS;
    if (
      /^functions (?:deploy|delete)$|^config push$|^migration repair$|^branches merge$/.test(
        command,
      )
    )
      return DEPLOY;
    if (!has(args, '--remote', '--linked', '--db-url', '--project-ref')) return null;
    if (/^(?:db reset|migration down)$/.test(command)) return DELETE;
    if (command === 'db query' && !has(args, '--read-only')) return DELETE;
    if (command === 'migration up' || group === 'seed') return DEPLOY;
    if (command === 'db push' && !has(args, '--dry-run')) return DEPLOY;
    return null;
  },

  gh(args, [command = '', action = '', target = '']) {
    // Like gh itself: a request that sends fields is a POST, unless told otherwise.
    const sendsFields = has(args, '-f', '-F', '--field', '--raw-field', '--input');
    const method = option(args, '-X', '--method')?.toUpperCase() ?? (sendsFields ? 'POST' : 'GET');
    if (command === 'api' && method === 'GET') return null;
    if (command === 'pr' && action === 'merge') return MERGE;
    if (command === 'auth' && action === 'token') return SECRETS;
    if (command === 'repo' && action === 'delete') return DELETE;
    if (command !== 'api') return null;
    if (method === 'DELETE' && /^\/?repos\/[^/]+\/[^/]+\/?$/.test(action || target)) return DELETE;
    if (args.some((arg) => /\/(?:merge|merges|auto_merge)$|mergePullRequest/.test(arg)))
      return MERGE;
    const branch = args.map((arg) => /git\/refs\/heads\/(.+)$/.exec(arg)?.[1]).find(Boolean);
    return PROTECTED_BRANCHES.has(branch) ? MERGE : null;
  },

  git(args, [command = '', , ...refs]) {
    if (args.some((arg) => /^core\.hooksPath/i.test(arg))) return SKIP_CHECKS;
    if (/^(?:commit|push|merge)$/.test(command) && has(args, '--no-verify')) return SKIP_CHECKS;
    // `-n` means "skip the checks" for commit, but only "try it" for push.
    const isFlag = (arg, i) => !MESSAGE_OPTIONS.test(args[i - 1] ?? '');
    if (
      command === 'commit' &&
      args.some((arg, i) => isFlag(arg, i) && /^-[aespvqz]*n[a-zA-Z]*$/.test(arg))
    ) {
      return SKIP_CHECKS;
    }
    if (command !== 'push') return null;
    if (has(args, '--mirror', '--all', '--branches')) return MERGE;
    const names = refs.map((ref) =>
      ref
        .replace(/^\+/, '')
        .split(':')
        .at(-1)
        .replace(/^refs\/heads\//, ''),
    );
    if (names.length === 0 || names.some((name) => name === 'HEAD' || name === '@')) {
      const folder = resolve(cwd, option(args, '-C') ?? '.');
      const current = spawnSync('git', ['branch', '--show-current'], {
        cwd: folder,
        encoding: 'utf8',
      });
      names.push(current.stdout?.trim() ?? '');
    }
    return names.some((name) => PROTECTED_BRANCHES.has(name)) ? MERGE : null;
  },

  dropdb: () => DELETE,
  testflight: () => DEPLOY,
};

const DESTRUCTIVE_SQL =
  /\b(?:drop\s+(?:database|schema|table|owned)|truncate|delete\s+from\b(?![^;]*\bwhere\b))/i;

// --- Files ---

/** `event.key` in code is not a key file. A real one has a folder or exists on disk. */
const SECRET_FOLDERS = /(?:^|\/)\.(?:ssh|aws|supabase)\/|\.config\/gh\/hosts\.yml$/;
const isSecretPath = (path) =>
  SECRET_FOLDERS.test(path) ||
  (isSecretFile(path) &&
    (!/\.key$/.test(path) || path.includes('/') || existsSync(resolve(cwd, path))));

const applied = Object.keys(readApplied(root));
const appliedPaths = [...applied, 'applied.json'].flatMap((name) => [
  name,
  `migrations/${name}`,
  `${MIGRATIONS_DIR}/${name}`,
]);
const folders = ['supabase', 'migrations', MIGRATIONS_DIR];

/** Compares a path, which may hold wildcards, with paths from the repository root. */
function matches(path, targets) {
  const clean = path
    .replace(`${root}/`, '')
    .replace(/^(?:\.{1,2}\/)+/, '')
    .replace(/\/+$/, '');
  if (!/[*?]/.test(clean)) return targets.includes(clean);
  // `*` alone, or `**/*.json`, is an everyday pattern. db:check still catches a changed migration.
  if (!clean.includes('migrations/')) return false;
  const pattern = clean
    .replace(/[.+^$(){}|[\]\\]/g, '\\$&')
    .replace(/\*+/g, '[^/]*')
    .replaceAll('?', '[^/]');
  return targets.some((target) => new RegExp(`^${pattern}$`).test(target));
}
const isApplied = (path) => matches(path, appliedPaths);

const READERS = new Set([
  ...[
    'cat',
    'head',
    'tail',
    'less',
    'more',
    'bat',
    'grep',
    'rg',
    'ls',
    'wc',
    'diff',
    'stat',
    'file',
  ],
  ...['sha256sum', 'echo', 'printf', 'test', '[', '[[', 'awk', 'jq', 'sort', 'cut', 'mkdir', 'for'],
  ...['db:mark-applied', 'db:check', 'psql', 'supabase', 'nl'],
]);

function changesApplied(program, args, writes) {
  if (writes.some(isApplied)) return true;
  if (READERS.has(program)) return false;
  const files = args.filter(isApplied);
  const holdsFolder = args.some((arg) => matches(arg, folders));

  if (program === 'cp') {
    const target = args.at(-1) ?? '';
    return isApplied(target) || (matches(target, folders) && files.length > 0);
  }
  if (program === 'sed')
    return files.length > 0 && args.some((arg) => /^(?:-[a-zA-Z]*i|--in-place)/.test(arg));
  if (program === 'find') return holdsFolder && has(args, '-delete', '-exec', '-execdir');
  if (program === 'git') {
    // `git restore` repairs a damaged file, and db:check catches a wrong version.
    const [command] = positionals('git', args);
    return /^(?:rm|mv|clean)$/.test(command ?? '') && (files.length > 0 || holdsFolder);
  }
  if (/^(?:rm|mv|rsync|shred)$/.test(program)) {
    const isInside = /\bcd\s+\S*migrations\b/.test(input.command);
    if (holdsFolder || (isInside && args.some((arg) => arg.includes('*')))) return true;
  }
  return files.length > 0;
}

// --- The check itself ---

function check(text) {
  for (const { words, writes, heredocs } of parseCommands(text)) {
    const { program, args } = findProgram(words);

    if (SHELLS.has(program) || program === 'eval') {
      const script =
        program === 'eval'
          ? args.join(' ')
          : args[args.findIndex((arg) => /^-\w*c$/.test(arg)) + 1];
      if (script !== undefined && script !== text) check(script);
      heredocs.forEach(check);
    }

    const rule = Object.hasOwn(RULES, program) ? RULES[program] : null;
    const reason = has(args, '--help') ? null : rule?.(args, positionals(program, args));
    if (reason) refuse(reason);

    const [group, action] = positionals(program, args);
    const runsSql =
      program === 'psql' || (program === 'supabase' && group === 'db' && action === 'query');
    if (runsSql && DESTRUCTIVE_SQL.test(input.command)) refuse(DELETE);

    // Code passed to node or python: look at every name in it.
    const code = INTERPRETERS.has(program)
      ? [...args.filter((arg) => /\s|\(/.test(arg)), ...heredocs]
      : [];
    const namesInCode = code.flatMap((source) => source.split(/[^\w./~*@-]+/));

    // Text for people is not a path: messages, search patterns and sentences.
    const isGit = program === 'git' || program === 'gh';
    const isSearch = /^(?:grep|rg)$/.test(program);
    const searched = isSearch ? args.find((arg) => !/^(?:-|\d+$)/.test(arg)) : undefined;
    const opensNothing =
      /^(?:ls|test|\[|\[\[|echo|printf)$/.test(program) ||
      (program === 'find' && !has(args, '-exec', '-execdir', '-delete')) ||
      (program === 'git' && /^(?:check-ignore|status)$/.test(group ?? ''));
    const paths = (opensNothing ? [] : words)
      .filter(
        (word, i) => word !== searched && !(isGit && MESSAGE_OPTIONS.test(words[i - 1] ?? '')),
      )
      .filter((word) => !(isSearch && word.startsWith('--exclude')))
      .concat(writes)
      .filter((word) => !/\s/.test(word))
      .flatMap((word) => word.split(/[=<>:,@]/));
    if ([...paths, ...namesInCode].some(isSecretPath)) {
      refuse(`this touches a file that holds secrets, and ${SECRETS}`);
    }

    if (changesApplied(program, args, writes)) refuse(APPLIED);
    if (namesInCode.some((name) => !name.includes('*') && isApplied(name))) refuse(APPLIED);
  }
}

const command = input.command ?? '';
const secrets = findSecrets(command);
if (secrets.length > 0)
  refuse(`the command contains what looks like a secret (${secrets[0].kind})`);
// In PowerShell a backslash separates folders. In other shells it escapes the next character.
check(tool === 'PowerShell' ? command.replaceAll('\\', '/') : command);
