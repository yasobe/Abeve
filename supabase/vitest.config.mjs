import { defineConfig } from 'vitest/config';

// functions/ belongs to other apps in this repository and runs on Deno.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
