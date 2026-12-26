import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** The same as `turbopack.rules` in next.config.ts. */
const documentsAsText = {
  name: 'documents-as-text',
  /** @param {string} code @param {string} id */
  transform: (code, id) => (id.endsWith('.md') ? `export default ${JSON.stringify(code)}` : null),
};

export default defineConfig({
  plugins: [documentsAsText],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Fails on purpose when a page script imports server code. Tests run on the server side.
      'server-only': fileURLToPath(new URL('./test/server-only.ts', import.meta.url)),
    },
  },
  test: { include: ['test/**/*.test.ts'] },
});
