import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from './database.types';

/**
 * The same limits are in the database: in the bucket `user-files`, and in private.limit_files() for
 * everything that one person stores together. Here they save a useless upload.
 */
export const FILE_BUCKET = 'user-files';
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_FILES = 100;
export const MAX_TOTAL_BYTES = 100 * 1024 * 1024;

const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
} as const;
export type FileType = keyof typeof EXTENSIONS;

const startsWith = (bytes: Uint8Array, expected: number[], from = 0) =>
  expected.every((byte, i) => bytes[from + i] === byte);
const ascii = (text: string) => Array.from(text, (char) => char.charCodeAt(0));

/** What the file is by its first bytes, whatever its name says. `null` for a type we do not accept. */
export function detectFileType(bytes: Uint8Array): FileType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) return 'image/webp';
  if (startsWith(bytes, ascii('%PDF-'))) return 'application/pdf';
  return null;
}

export type FileProblem =
  'too_large' | 'type_not_allowed' | 'type_does_not_match' | 'too_many_files' | 'storage_full';

const useSchema = z.object({ files: z.number(), bytes: z.number() });
export type FileUse = z.infer<typeof useSchema>;

/** Whether one more file of this size has a place. `null` when it does. */
export function checkRoom({ files, bytes }: FileUse, size: number): FileProblem | null {
  if (files >= MAX_FILES) return 'too_many_files';
  return bytes + size > MAX_TOTAL_BYTES ? 'storage_full' : null;
}

/** What to say about a file that was not accepted. */
export const fileProblemKey = (problem: FileProblem) => `files.${problem}` as const;

/** `null` when the file is fine. */
export function checkFile(bytes: Uint8Array, declaredType?: string): FileProblem | null {
  if (bytes.byteLength > MAX_FILE_BYTES) return 'too_large';
  const type = detectFileType(bytes);
  if (type === null) return 'type_not_allowed';
  return declaredType !== undefined && declaredType !== type ? 'type_does_not_match' : null;
}

export class FileProblemError extends Error {
  constructor(readonly problem: FileProblem) {
    super(problem);
  }
}

/** How many names the server gives at once. */
const PAGE = 100;

export interface FileStore {
  /** Returns the name of the new file. Throws FileProblemError if the file is not accepted. */
  add: (bytes: Uint8Array<ArrayBuffer>) => Promise<string>;
  list: () => Promise<string[]>;
  read: (name: string) => Promise<Blob>;
  remove: (name: string) => Promise<void>;
}

/** The files of the person who is signed in. The database refuses every other folder. */
export function createSupabaseFileStore(client: SupabaseClient<Database>): FileStore {
  const bucket = client.storage.from(FILE_BUCKET);
  const folder = async () => {
    const id = (await client.auth.getSession()).data.session?.user.id;
    if (id === undefined) throw new Error('Not signed in');
    return id;
  };
  const roomFor = async (size: number) => {
    const { data, error } = await client.rpc('my_file_use');
    if (error) throw new Error('Could not read how much is stored', { cause: error });
    return checkRoom(useSchema.parse(data), size);
  };
  return {
    add: async (bytes) => {
      const problem = checkFile(bytes);
      if (problem !== null) throw new FileProblemError(problem);
      // Never null here: checkFile refuses a type that is not known.
      const type = detectFileType(bytes) as FileType;
      const full = await roomFor(bytes.byteLength);
      if (full !== null) throw new FileProblemError(full);
      // The name that the person gave stays with them. It may hold private details.
      const name = `${crypto.randomUUID()}.${EXTENSIONS[type]}`;
      const { error } = await bucket.upload(`${await folder()}/${name}`, bytes, {
        contentType: type,
      });
      if (error) {
        // Another device may have used the last place meanwhile, and then the server refuses.
        const reason = await roomFor(bytes.byteLength).catch(() => null);
        if (reason !== null) throw new FileProblemError(reason);
        throw new Error('Could not upload the file', { cause: error });
      }
      return name;
    },
    list: async () => {
      const path = await folder();
      const names: string[] = [];
      for (;;) {
        const { data, error } = await bucket.list(path, { limit: PAGE, offset: names.length });
        if (error) throw new Error('Could not list the files', { cause: error });
        names.push(...data.map(({ name }) => name));
        if (data.length < PAGE) return names;
      }
    },
    read: async (name) => {
      const { data, error } = await bucket.download(`${await folder()}/${name}`);
      if (error) throw new Error('Could not read the file', { cause: error });
      return data;
    },
    remove: async (name) => {
      const { error } = await bucket.remove([`${await folder()}/${name}`]);
      if (error) throw new Error('Could not remove the file', { cause: error });
    },
  };
}
