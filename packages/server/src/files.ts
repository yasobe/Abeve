import { checkFile, FILE_BUCKET } from '@repo/shared';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { JobHandler } from './jobs';

export interface FileStorage {
  /** `null` if the file is not there. */
  read: (path: string) => Promise<{ bytes: Uint8Array; type: string } | null>;
  /** Up to a hundred names. */
  list: (folder: string) => Promise<string[]>;
  remove: (paths: string[]) => Promise<void>;
}

export function createFileStorage(url: string, secretKey: string): FileStorage {
  // Nobody signs in here, so there is no session to keep or renew.
  // Stryker disable next-line all: without a session these change nothing that a test can see
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const client = createClient(url, secretKey, options);
  const bucket = client.storage.from(FILE_BUCKET);
  return {
    read: async (path) => {
      const { data: exists } = await bucket.exists(path);
      if (!exists) return null;
      const { data, error } = await bucket.download(path);
      if (error) throw new Error(`Could not read a file: ${error.message}`);
      return { bytes: new Uint8Array(await data.arrayBuffer()), type: data.type };
    },
    list: async (folder) => {
      // Stryker disable next-line ObjectLiteral: 100 is also what the library asks for by itself
      const { data, error } = await bucket.list(folder, { limit: 100 });
      if (error) throw new Error(`Could not list files: ${error.message}`);
      return data.map(({ name }) => name);
    },
    remove: async (paths) => {
      const { error } = await bucket.remove(paths);
      if (error) throw new Error(`Could not remove files: ${error.message}`);
    },
  };
}

const checkSchema = z.object({ path: z.string().min(1) });

/** `files.check`: removes a file whose content is not what its sender said it is. */
export function createFileCheckHandler(storage: FileStorage): JobHandler {
  return async ({ payload }) => {
    const { path } = checkSchema.parse(payload);
    const file = await storage.read(path);
    if (file === null) return;
    const problem = checkFile(file.bytes, file.type);
    if (problem === null) return;
    console.warn(`Removing a file: ${problem}`);
    await storage.remove([path]);
  };
}

const deleteSchema = z.object({ folder: z.uuid() });

/** `files.delete`: removes everything that a deleted account left. Safe to repeat. */
export function createFileDeleteHandler(storage: FileStorage): JobHandler {
  return async ({ payload }) => {
    const { folder } = deleteSchema.parse(payload);
    let names = await storage.list(folder);
    while (names.length > 0) {
      await storage.remove(names.map((name) => `${folder}/${name}`));
      const left = await storage.list(folder);
      // Otherwise a file that cannot be removed would keep this running forever.
      if (left.some((name) => names.includes(name))) throw new Error('Some files were not removed');
      names = left;
    }
  };
}
