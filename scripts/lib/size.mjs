// Sizes of a finished build of the app, and what is over its limit.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const filesIn = (folder) =>
  readdirSync(folder, { recursive: true })
    .map((name) => join(folder, name))
    .filter((path) => statSync(path).isFile());
const sum = (numbers) => numbers.reduce((total, one) => total + one, 0);
const size = (path) => statSync(path).size;

/**
 * Only the code and the assets that we add. The size in the store also has the engine of React Native,
 * and is known only after a real build: docs/store-checklist.md.
 */
export function measureApp(dist) {
  const code = join(dist, '_expo/static/js');
  return {
    iosCode: sum(filesIn(join(code, 'ios')).map(size)),
    androidCode: sum(filesIn(join(code, 'android')).map(size)),
    // Web hosts send code compressed.
    browserCodeGzip: sum(
      filesIn(join(code, 'web')).map((path) => gzipSync(readFileSync(path)).length),
    ),
    assets: sum(filesIn(join(dist, 'assets')).map(size)),
  };
}

/** A size of zero is also a problem: it means that something else was measured. */
export function findOverweight(sizes, limits) {
  return Object.entries(limits).flatMap(([name, limit]) => {
    const found = sizes[name];
    if (!(found > 0)) return [`${name}: nothing was measured`];
    return found > limit ? [`${name}: ${found} bytes, and the limit is ${limit}`] : [];
  });
}
