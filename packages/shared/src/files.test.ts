import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { checkFile, createSupabaseFileStore, detectFileType, MAX_FILE_BYTES } from './files';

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
