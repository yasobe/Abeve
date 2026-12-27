import type { Page } from '@playwright/test';

/**
 * What the Content-Security-Policy blocked, on every page that was opened after this call.
 * A page that breaks its own policy looks fine, so nothing else shows it.
 */
export async function watchBlocked(page: Page): Promise<string[]> {
  const blocked: string[] = [];
  await page.exposeFunction('reportBlocked', (what: string) => {
    blocked.push(what);
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const { reportBlocked } = window as unknown as { reportBlocked: (what: string) => void };
      reportBlocked(`${location.pathname} ${event.effectiveDirective}: ${event.blockedURI}`);
    });
  });
  return blocked;
}
