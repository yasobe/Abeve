import { defineConfig, devices } from '@playwright/test';

// Set when the machine already has a browser, so Playwright does not download one.
const executablePath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

const WEB_URL = 'http://localhost:3100';
const MOBILE_URL = 'http://localhost:3101';

// Both servers run finished builds. `pnpm verify` builds first.
export default defineConfig({
  testDir: './e2e',
  // These need the real Supabase: playwright.stack.config.ts
  testIgnore: 'stack/**',
  forbidOnly: Boolean(process.env['CI']),
  use: {
    ...devices['Pixel 7'],
    // Smaller pictures, and still sharp on a phone. See e2e/accessibility.ts.
    ...(process.env['SCREENS_FOLDER'] !== undefined && { deviceScaleFactor: 2 }),
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    {
      name: 'web',
      testMatch: ['web.spec.ts', 'web-project.spec.ts', 'web-security.spec.ts'],
      use: { baseURL: WEB_URL },
    },
    // Alone and after the others, so nothing else slows down what it measures.
    {
      name: 'performance',
      testMatch: 'performance.spec.ts',
      workers: 1,
      dependencies: ['web', 'mobile app in a browser'],
      use: { baseURL: WEB_URL },
    },
    { name: 'mobile app in a browser', testMatch: 'mobile.spec.ts', use: { baseURL: MOBILE_URL } },
  ],
  webServer: [
    {
      command: 'pnpm --filter @repo/web exec next start --port 3100',
      url: WEB_URL,
      reuseExistingServer: false,
    },
    {
      command: 'pnpm --filter @repo/mobile exec expo serve dist --port 3101',
      url: MOBILE_URL,
      reuseExistingServer: false,
    },
  ],
});
