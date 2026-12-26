import { existsSync } from 'node:fs';

const PREINSTALLED_CHROMIUM = '/opt/pw-browsers/chromium';

/** Set when the machine already has a browser, so Playwright does not download one. */
export function preinstalledBrowser() {
  const path =
    process.env.PLAYWRIGHT_CHROMIUM_PATH ??
    (existsSync(PREINSTALLED_CHROMIUM) ? PREINSTALLED_CHROMIUM : undefined);
  return path ? { PLAYWRIGHT_CHROMIUM_PATH: path } : {};
}
