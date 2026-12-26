import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSecrets, isSecretFile } from './secrets.mjs';

// Built from parts, so this file does not look like it holds secrets.
const random = 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4';
const base64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const jwt = (role) => [base64({ alg: 'HS256', typ: 'JWT' }), base64({ role }), random].join('.');

const SECRETS = {
  'Supabase secret key': 'sb_' + `secret_${random}`,
  'GitHub token': 'ghp' + `_${random}`,
  'AWS access key': 'AKIA' + 'ABCDEFGH12345678',
  'Stripe secret key': 'sk_' + `live_${random}`,
  'Anthropic or OpenAI key': 'sk-' + `ant-${random}`,
  'Resend key': 're_' + `a1B2c3D4_${random}`,
  'private key': '-----BEGIN ' + 'PRIVATE KEY-----',
  'signed token': jwt('service_role'),
  'database password': 'postgres://' + `admin:${random}@db.example.com/postgres`,
  password: 'export PGPASS' + `WORD=${random.slice(0, 16)}`,
  'hard-coded secret value': `const apiKey = '${random}';`,
};

for (const [kind, text] of Object.entries(SECRETS)) {
  test(`finds: ${kind}`, () => {
    const found = findSecrets(`first line\n${text}`);
    assert.ok(found.some((item) => item.kind === kind && item.line === 2));
  });
}

test('never returns the secret itself', () => {
  const found = findSecrets(Object.values(SECRETS).join('\n'));
  assert.ok(!JSON.stringify(found).includes(random));
});

const HARMLESS = {
  'publishable key': `const key = 'sb_publishable_${random}';`,
  'legacy anon key': `const anonKey = '${jwt('anon')}';`,
  'variable read': 'const token = process.env.SUPABASE_ACCESS_TOKEN_2026;',
  'local database': 'postgres://postgres:' + 'postgres@127.0.0.1:54322/postgres',
  placeholder: 'postgres://postgres:' + '[YOUR-PASSWORD]@db.example.com/postgres',
  'code that reads a password': 'const password = form.' + 'values.password2;',
  'password rule': 'const password = z.string().min(12);',
  prose: 'The secret: never put one of these in the code.',
};

for (const [name, text] of Object.entries(HARMLESS)) {
  test(`allows: ${name}`, () => assert.deepEqual(findSecrets(text), []));
}

test('knows which files hold secrets', () => {
  for (const path of [
    '.env',
    'apps/web/.env.local',
    'keys/a.p8',
    'x/credentials.json',
    'id_ed25519',
  ]) {
    assert.equal(isSecretFile(path), true, path);
  }
  for (const path of ['apps/web/.env.example', 'src/env.ts', 'package.json']) {
    assert.equal(isSecretFile(path), false, path);
  }
});
