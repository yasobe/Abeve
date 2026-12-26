import { defineConfig, devices } from '@playwright/test';

// The app and the website against the real Supabase on this computer. Run it with `pnpm check:stack`,
// which starts Supabase, builds both, and passes the addresses.
const executablePath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

const WEB_URL = 'http://localhost:3200';
const APP_URL = 'http://localhost:3201';

export default defineConfig({
  testDir: './e2e/stack',
  forbidOnly: Boolean(process.env['CI']),
  workers: 1,
  timeout: 60_000,
  use: {
    ...devices['Pixel 7'],
    // Smaller pictures, and still sharp on a phone. See e2e/accessibility.ts.
    ...(process.env['SCREENS_FOLDER'] !== undefined && { deviceScaleFactor: 2 }),
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'app', testMatch: 'app-*.spec.ts', use: { baseURL: APP_URL } },
    { name: 'website', testMatch: 'web-*.spec.ts', use: { baseURL: WEB_URL } },
  ],
  webServer: [
    {
      command: 'pnpm --filter @repo/web exec next start --port 3200',
      url: WEB_URL,
      reuseExistingServer: false,
    },
    {
      command: 'pnpm --filter @repo/mobile exec expo serve .expo/stack --port 3201',
      url: APP_URL,
      reuseExistingServer: false,
    },
  ],
});
