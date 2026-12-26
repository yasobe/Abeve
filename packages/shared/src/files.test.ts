import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import {
  checkFile,
  checkRoom,
  createSupabaseFileStore,
  detectFileType,
  fileProblemKey,
  MAX_FILE_BYTES,
  MAX_FILES,
  MAX_TOTAL_BYTES,
} from './files';
import { messages } from './i18n';

const text = (value: string) => new TextEncoder().encode(value);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('a file', () => {
  it.each([
    ['image/png', PNG],
    ['image/jpeg', Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])],
    ['image/webp', text('RIFF1234WEBPVP8 ')],
    ['application/pdf', text('%PDF-1.7')],
  ])('is recognized as %s by its content', (type, bytes) => {
    expect(detectFileType(bytes)).toBe(type);
    expect(checkFile(bytes, type)).toBeNull();
  });

  it.each([
    ['a web page', text('<html></html>')],
    ['a picture that can hold code', text('<svg onload="alert(1)"/>')],
    ['a sound file, which starts like webp', text('RIFF1234WAVEfmt ')],
    ['nothing', new Uint8Array()],
  ])('is refused when it is %s', (_name, bytes) => {
    expect(checkFile(bytes)).toBe('type_not_allowed');
  });

  it('is refused when it is too large, or not what it says', () => {
    const large = new Uint8Array(MAX_FILE_BYTES + 1);
    large.set(PNG);
    expect(checkFile(large)).toBe('too_large');
    expect(checkFile(large.subarray(0, MAX_FILE_BYTES))).toBeNull();
    expect(checkFile(PNG, 'application/pdf')).toBe('type_does_not_match');
  });
});

describe('the files of a person', () => {
  it('are all listed, also when the server gives them in parts', async () => {
    const files = Array.from({ length: 250 }, (_, i) => ({ name: `${i}.png` }));
    const bucket = {
      list: (folder: string, { limit = 100, offset = 0 } = {}) =>
        Promise.resolve({
          data: folder === 'me' ? files.slice(offset, offset + limit) : [],
          error: null,
        }),
    };
    const client = {
      auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: 'me' } } } }) },
      storage: { from: () => bucket },
    };
    const store = createSupabaseFileStore(client as unknown as SupabaseClient<Database>);
    expect(await store.list()).toEqual(files.map(({ name }) => name));
  });
});

describe('the room of a person', () => {
  const room = { files: MAX_FILES - 1, bytes: MAX_TOTAL_BYTES - 10 };

  it('ends at the last file and at the last byte', () => {
    expect(checkRoom(room, 10)).toBeNull();
    expect(checkRoom(room, 11)).toBe('storage_full');
    expect(checkRoom({ ...room, files: MAX_FILES }, 1)).toBe('too_many_files');
  });

  it('is written in the texts as it is', () => {
    for (const texts of Object.values(messages)) {
      expect(texts[fileProblemKey('too_many_files')]).toContain(`${MAX_FILES}`);
      expect(texts[fileProblemKey('storage_full')]).toContain(`${MAX_TOTAL_BYTES / 1024 ** 2}`);
      expect(texts[fileProblemKey('too_large')]).toContain(`${MAX_FILE_BYTES / 1024 ** 2}`);
      expect(texts['terms.content.limits']).toMatch(/100.*5.*100/);
    }
  });

  /** A server where this much is stored, before the upload and after it. */
  function store(uses: { files: number; bytes: number }[], uploadError: Error | null = null) {
    const upload = vi.fn(() => Promise.resolve({ error: uploadError }));
    const client = {
      auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: 'me' } } } }) },
      rpc: () => Promise.resolve({ data: uses.length > 1 ? uses.shift() : uses[0], error: null }),
      storage: { from: () => ({ upload }) },
    };
    return {
      upload,
      ...createSupabaseFileStore(client as unknown as SupabaseClient<Database>),
    };
  }

  it('is asked for before sending', async () => {
    const { add, upload } = store([{ files: MAX_FILES, bytes: 0 }]);
    await expect(add(PNG)).rejects.toMatchObject({ problem: 'too_many_files' });
    expect(upload).not.toHaveBeenCalled();
    expect(await store([{ files: 0, bytes: 0 }]).add(PNG)).toMatch(/^[0-9a-f-]{36}\.png$/);
  });

  it('explains a refusal of the server, when another device was faster', async () => {
    const refused = new Error('refused');
    const full = { files: 1, bytes: MAX_TOTAL_BYTES };
    await expect(store([{ files: 0, bytes: 0 }, full], refused).add(PNG)).rejects.toMatchObject({
      problem: 'storage_full',
    });
    await expect(store([{ files: 0, bytes: 0 }], refused).add(PNG)).rejects.toThrow('upload');
  });
});
