import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { setting } from './local';

/** Everything that a visitor of the website or the app downloads. */
const PUBLIC_FOLDERS = ['apps/web/.next/static', 'apps/mobile/.expo/stack'];
const SECRETS = ['SUPABASE_SECRET_KEY', 'CRON_SECRET', 'WEBHOOK_SECRET_EXAMPLE'];

test('no secret is in what visitors download', async () => {
  let files = 0;
  let hasPublicKey = false;
  for (const folder of PUBLIC_FOLDERS) {
    for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const content = await readFile(join(entry.parentPath, entry.name), 'latin1');
      files++;
      hasPublicKey ||= content.includes(setting('STACK_PUBLISHABLE_KEY'));
      const found = SECRETS.filter((name) => content.includes(setting(name)));
      expect(found, entry.name).toEqual([]);
    }
  }
  // Proves that the search works: the public key is there, as it should be.
  expect(files).toBeGreaterThan(10);
  expect(hasPublicKey).toBe(true);
});
