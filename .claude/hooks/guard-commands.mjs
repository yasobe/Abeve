// Before Bash: no production deploys, no database deletion, no reading of secret files, no merging.
// Permission rules match text only, so this hook also understands wrappers like `npx` and `sh -c`.
// It reduces mistakes. The real boundary is that production credentials are not on this machine.
import { APPLIED_FILE, MIGRATIONS_DIR, readApplied } from '../../scripts/lib/migrations.mjs';
import { findSecrets, isSecretFile } from '../../scripts/lib/secrets.mjs';
import { block, readInput, root } from './lib.mjs';

const PROTECTED_BRANCHES = new Set(['claude/tick-futures-app', 'main', 'master']);
const WRAPPERS = new Set([
  ...['sudo', 'env', 'command', 'exec', 'nohup', 'time', 'timeout', 'xargs', 'nice', 'eval'],
  ...['bash', 'sh', 'zsh', 'npx', 'bunx', 'pnpx', 'pnpm', 'npm', 'yarn', 'bun', 'dlx', 'run', 'x'],
]);
const TOOLS = new Set(['eas', 'vercel', 'supabase', 'gh', 'git', 'psql', 'dropdb']);
const READERS = new Set([
  'cat',
  'head',
  'tail',
  'less',
  'grep',
  'rg',
  'ls',
  'wc',
  'diff',
  'sha256sum',
]);

const DEPLOY =
  'only the user deploys to production. Prepare it, and write the steps in docs/HUMAN-TASKS.md';
const DELETE = 'this deletes a database, project or environment. Only the user may do it';
const SECRETS = 'this prints or changes secrets. Only the user handles them';
const MERGE =
  'only the user merges or changes the main branch. Push a branch and open a pull request';

const { tool_input: input } = readInput();

/** Text written to a file by `cat <<EOF` is content, not a command. */
function withoutFileContent(command) {
  return command.replace(
    /^([^\n]*\b(?:cat|tee)\b[^\n]*)<<-?\s*(['"]?)(\w+)\2([^\n]*)\n[\s\S]*?\n\s*\3[ \t]*$/gm,
    '$1$4',
  );
}

function parse(segment) {
  const words = segment
    .replace(/["'\\]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const names = words.map((word) => (word.split('/').at(-1) ?? '').replace(/@[\w.^~-]+$/, ''));
  const normal = names.map((name) =>
    name === 'eas-cli' ? 'eas' : name === 'vc' ? 'vercel' : name,
  );
  // Skip variables, wrappers and their options until the real program.
  let start = 0;
  const wrapped = WRAPPERS.has(normal[0] ?? '') || /^\w+=/.test(words[0] ?? '');
  if (wrapped) {
    const tool = normal.findIndex((name) => TOOLS.has(name));
    start =
      tool >= 0
        ? tool
        : words.findIndex((word, i) => !/^\w+=|^-/.test(word) && !WRAPPERS.has(normal[i]));
  }
  return { program: normal[start] ?? '', args: words.slice(start + 1), words };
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
const starts = (args, ...expected) => {
  const plain = args.filter((arg) => !arg.startsWith('-'));
  return expected.every((word, i) => plain[i] === word);
};
const SAFE_TARGETS = new Set(['development', 'preview', 'staging']);

const RULES = {
  eas: (args) => {
    if (starts(args, 'submit') || has(args, '--auto-submit', '--auto-submit-with-profile'))
      return DEPLOY;
    // Without a profile, `eas build` uses the production one.
    if (starts(args, 'build') && !SAFE_TARGETS.has(option(args, '--profile', '-e') ?? ''))
      return DEPLOY;
    if (starts(args, 'update')) {
      const targets = [
        option(args, '--branch'),
        option(args, '--channel'),
        option(args, '--environment'),
      ];
      const given = targets.filter((target) => target !== undefined);
      if (given.length === 0 || !given.every((target) => SAFE_TARGETS.has(target))) return DEPLOY;
    }
    if (starts(args, 'deploy') && has(args, '--prod', '--production', '--alias')) return DEPLOY;
    if (args.some((arg) => /^(?:env:(?:get|pull|exec|list)|credentials)$/.test(arg)))
      return SECRETS;
    if (args.some((arg) => /:delete$/.test(arg))) return DELETE;
    return null;
  },
  vercel: (args) => {
    if (has(args, '--prod', '--production') || starts(args, 'promote') || starts(args, 'rollback'))
      return DEPLOY;
    if ([option(args, '--target'), option(args, '--environment')].includes('production'))
      return DEPLOY;
    if (starts(args, 'alias')) return DEPLOY;
    if (starts(args, 'env', 'pull') || starts(args, 'pull')) return SECRETS;
    if (starts(args, 'remove') || starts(args, 'rm') || starts(args, 'project', 'rm'))
      return DELETE;
    return null;
  },
  supabase: (args) => {
    const remote = has(args, '--remote', '--linked', '--db-url', '--project-ref');
    if (starts(args, 'projects', 'delete') || starts(args, 'branches', 'delete')) return DELETE;
    if (starts(args, 'db', 'reset') && remote) return DELETE;
    if (starts(args, 'migration', 'down') && remote) return DELETE;
    if (starts(args, 'projects', 'api-keys') || starts(args, 'secrets')) return SECRETS;
    if (starts(args, 'db', 'push') && remote && !has(args, '--dry-run')) return DEPLOY;
    if (starts(args, 'migration', 'up') && remote) return DEPLOY;
    if (starts(args, 'migration', 'repair') || starts(args, 'config', 'push')) return DEPLOY;
    if (starts(args, 'functions', 'deploy') || starts(args, 'functions', 'delete')) return DEPLOY;
    return null;
  },
  gh: (args) => {
    if (
      starts(args, 'pr', 'merge') ||
      args.some((arg) => /\/(?:merge|merges|auto_merge)$/.test(arg))
    )
      return MERGE;
    if (starts(args, 'repo', 'delete')) return DELETE;
    return null;
  },
  git: (args) => {
    if (has(args, '--no-verify') && (starts(args, 'push') || starts(args, 'commit'))) {
      return 'the local checks must run. Fix the problem instead of skipping them';
    }
    if (!starts(args, 'push')) return null;
    const targets = args.map((arg) =>
      arg
        .replace(/^\+/, '')
        .split(':')
        .at(-1)
        .replace(/^refs\/heads\//, ''),
    );
    return targets.some((target) => PROTECTED_BRANCHES.has(target)) ||
      has(args, '--mirror', '--all')
      ? MERGE
      : null;
  },
  dropdb: () => DELETE,
};

const command = withoutFileContent(input.command ?? '');
const refuse = (reason) => block(`Blocked: ${reason}.`);

if (/\b(?:psql|supabase|pglite)\b/.test(command)) {
  if (/\b(?:drop\s+(?:database|schema|table|owned)|truncate)\b/i.test(command)) refuse(DELETE);
}

const secrets = findSecrets(input.command ?? '');
if (secrets.length > 0)
  refuse(`the command contains what looks like a secret (${secrets[0].kind})`);

const applied = Object.keys(readApplied(root));
const touchesApplied = (text) =>
  text.includes(APPLIED_FILE) ||
  applied.some((name) => text.includes(name)) ||
  // A wildcard or the whole folder includes migrations that ran.
  new RegExp(`${MIGRATIONS_DIR}/?(?:\\*[^\\s]*)?(?=\\s|$)`).test(text);

for (const segment of command.split(/&&|\|\||[;|&\n()`]/)) {
  const { program, args, words } = parse(segment);

  const reason = Object.hasOwn(RULES, program) ? RULES[program](args) : null;
  if (reason) refuse(reason);

  const isMessage = program === 'git' && starts(args, 'commit');
  const paths = words.flatMap((word) => word.split(/[=<>:,@]/));
  if (!isMessage && paths.some(isSecretFile))
    refuse('this touches a file that holds secrets. Only the user handles them');

  const plain = segment.replace(/["'\\]/g, '');
  if (touchesApplied(plain)) {
    const redirectTarget = plain.split('>').slice(1).join(' ');
    const writesBack = plain.includes('>') && touchesApplied(redirectTarget);
    // `git restore` stays allowed: it repairs a damaged file, and db:check catches a wrong version.
    const isReader =
      READERS.has(program) || (program === 'git' && !/^(?:rm|mv|clean)$/.test(args[0] ?? ''));
    const isOwnScript = program === 'db:mark-applied' || program === 'db:check';
    if (writesBack || (!isReader && !isOwnScript)) {
      refuse('this may change a migration that already ran. Write a new migration instead');
    }
  }
}
