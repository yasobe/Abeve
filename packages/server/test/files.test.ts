import { describe, expect, it, vi } from 'vitest';
import { createFileCheckHandler, createFileDeleteHandler, type FileStorage } from '../src/files';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const HTML = new TextEncoder().encode('<script>alert(1)</script>');
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function fakeStorage(files: Record<string, { bytes: Uint8Array; type: string }>) {
  const storage: FileStorage = {
    read: (path) => Promise.resolve(files[path] ?? null),
    list: (folder) =>
      Promise.resolve(
        Object.keys(files)
          .filter((path) => path.startsWith(`${folder}/`))
          .map((path) => path.slice(folder.length + 1))
          .slice(0, 100),
      ),
    remove: (paths) => {
      for (const path of paths) Reflect.deleteProperty(files, path);
      return Promise.resolve();
    },
  };
  return { storage, files };
}
const job = (payload: unknown) => ({ id: 'job', payload, userId: null, attempt: 1 });

describe('checking a new file', () => {
  const check = async (bytes: Uint8Array, type: string) => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    log.mockClear();
    const { storage, files } = fakeStorage({ 'a/x.png': { bytes, type } });
    await createFileCheckHandler(storage)(job({ path: 'a/x.png' }));
    // A file that disappears must leave a line in the log.
    expect(log).toHaveBeenCalledTimes('a/x.png' in files ? 0 : 1);
    return Object.keys(files);
  };

  it('keeps a file that is what it says', async () => {
    expect(await check(PNG, 'image/png')).toEqual(['a/x.png']);
  });

  it('removes a page that pretends to be a picture, and a picture with a wrong type', async () => {
    expect(await check(HTML, 'image/png')).toEqual([]);
    expect(await check(PNG, 'application/pdf')).toEqual([]);
  });

  it('is fine when the file was already removed, and fails when it cannot be read', async () => {
    const { storage } = fakeStorage({});
    await createFileCheckHandler(storage)(job({ path: 'a/gone.png' }));
    const broken = { ...storage, read: () => Promise.reject(new Error('offline')) };
    await expect(createFileCheckHandler(broken)(job({ path: 'a/x.png' }))).rejects.toThrow(
      'offline',
    );
  });
});

describe('deleting the files of a deleted account', () => {
  const file = { bytes: PNG, type: 'image/png' };

  it('removes all of them, also more than one page, and nothing of anyone else', async () => {
    const mine = Array.from({ length: 250 }, (_, i) => [`${USER}/${i}.png`, file] as const);
    const { storage, files } = fakeStorage({ ...Object.fromEntries(mine), 'other/1.png': file });
    const remove = createFileDeleteHandler(storage);
    await remove(job({ folder: USER }));
    expect(Object.keys(files)).toEqual(['other/1.png']);
    // Again, as after a worker that stopped in the middle.
    await remove(job({ folder: USER }));
    expect(Object.keys(files)).toEqual(['other/1.png']);
  });

  it('fails when a file stays, and refuses a folder that is not an account', async () => {
    const { storage } = fakeStorage({ [`${USER}/1.png`]: file });
    const stuck = { ...storage, remove: () => Promise.resolve() };
    await expect(createFileDeleteHandler(stuck)(job({ folder: USER }))).rejects.toThrow(
      'were not removed',
    );
    await expect(createFileDeleteHandler(storage)(job({ folder: '' }))).rejects.toThrow();
  });
});
