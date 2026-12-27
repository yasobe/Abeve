import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';

/** Apple asks for 44 in https://developer.apple.com/design/human-interface-guidelines/buttons */
const SMALLEST_TOUCH = 44;

/** `pnpm screens` turns this on. The pictures are for people to look at, and no test compares them. */
const SCREENS_FOLDER = process.env['SCREENS_FOLDER'];
/** Enough for the end of the longest document. A longer list only repeats the same card. */
const MAX_PICTURE_HEIGHT = 3000;
const DESKTOP = { width: 1280, height: 800 };

interface ScreenOptions {
  /** The name of the pictures. Without it none are taken. */
  name?: string;
  /** Also at the width of a computer. For the dashboard. */
  desktop?: boolean;
  /** What is covered in the pictures, such as a secret. */
  hide?: Locator[];
}

/**
 * What a machine can check about the screen that is open now, in light and in dark: names for a
 * screen reader, contrast, touch size, and that nothing is cut on a narrow screen. A person with a
 * phone checks the rest: docs/accessibility-checklist.md.
 */
export async function expectAccessible(page: Page, options: ScreenOptions = {}): Promise<void> {
  // Next.js sends the title a moment after the page. A page that never gets one fails here.
  await expect(page).toHaveTitle(/\S/);
  await checkColors(page, options, '');
  const phone = page.viewportSize();
  if (options.desktop === true) {
    await page.setViewportSize(DESKTOP);
    await checkColors(page, options, '-desktop');
    if (phone) await page.setViewportSize(phone);
  }

  const targets = page.locator(
    'button, a, summary, input:not([type=hidden]), select, [role=button], [role=tab], [role=radio], [role=switch], [role=menuitem], [role=menuitemradio]',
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

async function checkColors(page: Page, options: ScreenOptions, suffix: string): Promise<void> {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      // The app has one screen at a time, without the regions of a website.
      .disableRules(['region', 'landmark-one-main'])
      .analyze();
    // Every problem fails, and not only the serious and critical ones.
    const found = violations.map(
      ({ id, impact, nodes }) => `${id} (${impact}): ${nodes.map((n) => n.html).join('\n')}`,
    );
    expect(found, `${page.url()}, ${colorScheme}${suffix}`).toEqual([]);
    if (SCREENS_FOLDER !== undefined && options.name !== undefined) {
      const language = await page.locator('html').getAttribute('lang');
      const file = `${options.name}-${language}-${colorScheme}${suffix}.png`;
      await photograph(page, `${SCREENS_FOLDER}/${file}`, options.hide ?? []);
    }
  }
}

/** The whole screen, also what a person would scroll to. */
async function photograph(page: Page, path: string, mask: Locator[]): Promise<void> {
  const size = page.viewportSize();
  // The app scrolls inside the screen, so the screen has to grow for the picture.
  // Under an open window nothing scrolls, so there only the window counts.
  const hidden = await page.evaluate(() =>
    Math.max(
      0,
      ...Array.from(
        (document.querySelector('[aria-modal=true]') ?? document.body).querySelectorAll('*'),
      )
        .filter((element) => /auto|scroll/.test(getComputedStyle(element).overflowY))
        .map((element) => element.scrollHeight - element.clientHeight),
    ),
  );
  if (size && hidden > 0) await page.setViewportSize({ ...size, height: size.height + hidden });
  const { width, height } = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  }));
  // A question covers the part of the page that is seen, so only that part is in the picture.
  const isQuestion = (await page.locator('dialog[open], [aria-modal=true]').count()) > 0;
  await page.screenshot({
    path,
    ...(!isQuestion && {
      fullPage: true,
      clip: { x: 0, y: 0, width, height: Math.min(height, MAX_PICTURE_HEIGHT) },
    }),
    animations: 'disabled',
    caret: 'hide',
    mask,
    maskColor: '#8a94a3',
  });
  if (size && hidden > 0) await page.setViewportSize(size);
}
