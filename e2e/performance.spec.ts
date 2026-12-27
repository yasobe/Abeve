import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Budget {
  scriptBytesPerPage: number;
  allBytesPerPage: number;
  largestContentfulPaintMs: number;
  cumulativeLayoutShift: number;
}
const { website: budget } = JSON.parse(
  readFileSync(join(import.meta.dirname, '../scripts/budgets.json'), 'utf8'),
) as { website: Budget };

/** A slow phone on a slow mobile network, so a fast computer does not hide a heavy page. */
const SLOW = { latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 };
const SLOWER_PROCESSOR = 4;

async function measure(page: Page, path: string) {
  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.setCacheDisabled', { cacheDisabled: true });
  await client.send('Network.emulateNetworkConditions', { offline: false, ...SLOW });
  await client.send('Emulation.setCPUThrottlingRate', { rate: SLOWER_PROCESSOR });
  const types = new Map<string, string>();
  const bytes = { script: 0, all: 0 };
  client.on('Network.responseReceived', ({ requestId, type }) => types.set(requestId, type));
  client.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    bytes.all += encodedDataLength;
    if (types.get(requestId) === 'Script') bytes.script += encodedDataLength;
  });

  await page.goto(path, { waitUntil: 'networkidle' });
  const paint = await page.evaluate(
    () =>
      new Promise<{ largest: number; shift: number }>((resolve) => {
        const seen = { largest: 0, shift: 0 };
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) seen.largest = entry.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            seen.shift += (entry as PerformanceEntry & { value: number }).value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => {
          resolve(seen);
        }, 300);
      }),
  );
  await client.detach();
  return { ...paint, ...bytes };
}

const PATHS = [
  '/',
  '/privacy',
  '/dashboard/users',
  '/project',
  '/project/tasks',
  '/project/control',
  '/learn',
  '/learn/11',
  '/learn/glossary',
];
for (const path of PATHS) {
  test(`${path} is light, and fast on a slow phone`, async ({ browser, baseURL }) => {
    const runs: Awaited<ReturnType<typeof measure>>[] = [];
    // The middle one of three, because one slow moment of this computer says nothing about the page.
    for (let i = 0; i < 3; i++) {
      const page = await browser.newPage({ ...(baseURL !== undefined && { baseURL }) });
      runs.push(await measure(page, path));
      await page.close();
    }
    const middle = (name: 'largest' | 'shift' | 'script' | 'all') =>
      runs.map((run) => run[name]).sort((a, b) => a - b)[1] ?? NaN;
    console.log(
      `${path}: main content after ${Math.round(middle('largest'))} ms, moved ${middle('shift').toFixed(3)}, ` +
        `code ${Math.round(middle('script') / 1000)} kB, all ${Math.round(middle('all') / 1000)} kB`,
    );
    // Zero would mean that nothing was measured.
    expect(middle('largest')).toBeGreaterThan(0);
    expect(middle('script')).toBeGreaterThan(0);
    expect(middle('largest')).toBeLessThanOrEqual(budget.largestContentfulPaintMs);
    expect(middle('shift')).toBeLessThanOrEqual(budget.cumulativeLayoutShift);
    expect(middle('script')).toBeLessThanOrEqual(budget.scriptBytesPerPage);
    expect(middle('all')).toBeLessThanOrEqual(budget.allBytesPerPage);
  });
}
