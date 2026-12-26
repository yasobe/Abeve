import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Apple asks for 44 in https://developer.apple.com/design/human-interface-guidelines/buttons */
const SMALLEST_TOUCH = 44;

/**
 * What a machine can check about the screen that is open now, in light and in dark: names for a
 * screen reader, contrast, touch size, and that nothing is cut on a narrow screen. A person with a
 * phone checks the rest: docs/accessibility-checklist.md.
 */
export async function expectAccessible(page: Page): Promise<void> {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      // The app has one screen at a time, without the regions of a website.
      .disableRules(['region', 'landmark-one-main'])
      .analyze();
    const found = violations.map(
      ({ id, nodes }) => `${id}: ${nodes.map((n) => n.html).join('\n')}`,
    );
    expect(found, `${page.url()}, ${colorScheme}`).toEqual([]);
  }

  const targets = page.locator(
    'button, a, input:not([type=hidden]), [role=button], [role=tab], [role=radio], [role=switch]',
  );
  for (const target of await targets.filter({ visible: true }).all()) {
    const box = await target.boundingBox();
    const name = await target.evaluate((element) => element.outerHTML.slice(0, 200));
    expect(Math.min(box?.width ?? 0, box?.height ?? 0), name).toBeGreaterThanOrEqual(
      SMALLEST_TOUCH,
    );
  }

  // 320 wide is what is left of a small screen after enlarging everything.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 480 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${page.url()} is cut on a narrow screen`).toBeLessThanOrEqual(0);
  if (size) await page.setViewportSize(size);
}
