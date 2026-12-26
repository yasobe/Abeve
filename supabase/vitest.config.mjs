import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // functions/ belongs to other apps in this repository and runs on Deno.
    include: ['tests/**/*.test.ts'],
    // In memory every file has its own database. The real one is shared, and two files that add the
    // same people at the same time would wait for each other.
    fileParallelism: !process.env.TEST_DATABASE_URL,
  },
});
