// Before Edit, Write and NotebookEdit: no secrets in code, no edits to migrations that already ran.
import { APPLIED_FILE, MIGRATIONS_DIR, readApplied } from '../../scripts/lib/migrations.mjs';
import { findSecrets, isSecretFile } from '../../scripts/lib/secrets.mjs';
import { block, readInput, repoPath, root } from './lib.mjs';

const { tool_input: input, cwd } = readInput();
const path = repoPath(input.file_path ?? input.notebook_path ?? '', cwd);

if (isSecretFile(path)) {
  block(
    `Blocked: ${path} holds secrets. Only the user edits it. Document the variable in .env.example.`,
  );
}

if (path === APPLIED_FILE) {
  block(`Blocked: ${APPLIED_FILE} is a record of what ran. Use "pnpm db:mark-applied <file>".`);
}

if (
  path.startsWith(`${MIGRATIONS_DIR}/`) &&
  path.slice(MIGRATIONS_DIR.length + 1) in readApplied(root)
) {
  block(`Blocked: ${path} already ran. Write a new migration that makes the change instead.`);
}

const added = [input.content, input.new_string, input.new_source].filter(Boolean).join('\n');
const secrets = findSecrets(added);
if (secrets.length > 0) {
  const kinds = [...new Set(secrets.map(({ kind }) => kind))].join(', ');
  block(
    `Blocked: this looks like a secret (${kinds}). Read it from an environment variable, ` +
      'and add a step to docs/HUMAN-TASKS.md for the user to set the value.',
  );
}
