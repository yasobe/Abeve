import { expect, test, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expectAccessible } from './accessibility';

/** The documents themselves, so the site is compared with them and not with a copy. */
const document = (path: string) => readFileSync(join(import.meta.dirname, '../docs', path), 'utf8');
const stages = [...document('STATUS.md').matchAll(/^\| (\d+) \| ([^|]+) \| ([^|]+) \|/gm)].map(
  ([, number = '', name = '', state = '']) => ({ number, name, state }),
);
const tasks = document('HUMAN-TASKS.md')
  .split(/^### /m)
  .slice(1)
  .map((text) => ({
    number: /^\d+/.exec(text)?.[0] ?? '',
    title: /^\d+\. (.+)$/m.exec(text)?.[1]?.replaceAll('`', '') ?? '',
    isDone: text.includes('**מצב:** בוצעה'),
    isPhone: text.includes('**אפשר מהאייפון:** כן'),
  }));
const open = tasks.filter(({ isDone }) => !isDone);

const PAGES = [
  ['/project', 'project'],
  ['/project/stages', 'project-stages'],
  ['/project/tasks', 'project-tasks'],
  ['/project/control', 'project-control'],
  ['/project/design', 'project-design-precise'],
  ['/learn', 'learn'],
  ['/learn/website', 'learn-lesson'],
  ['/learn/map', 'learn-map'],
  ['/learn/glossary', 'learn-glossary'],
  ['/learn/practice', 'learn-practice'],
] as const;

/** A value inside a sentence has marks around it that nobody sees, and keep its direction. */
const put = (value: number | string) => `\u2068${value}\u2069`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const task = (page: Page, number: string) => page.locator(`#task-${number}`);
const region = (page: Page, name: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });

test('the first screen says what waits, where we are and what is next', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'מצב הפרויקט' }).click();
  await expect(page.getByRole('heading', { name: 'מצב הפרויקט', level: 1 })).toBeVisible();

  // What needs an action is first.
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('מחכה לך עכשיו');
  const [first] = open;
  await expect(region(page, 'מחכה לך עכשיו').getByRole('listitem').first()).toContainText(
    first?.title ?? 'no task',
  );
  await expect(
    page.getByRole('link', { name: `לכל המשימות. פתוחות: ${put(open.length)}` }),
  ).toBeVisible();

  const merged = stages.filter(({ state }) => state === 'מוזגה');
  const current = stages.find(({ state }) => state !== 'מוזגה');
  await expect(region(page, 'איפה אנחנו')).toContainText(current?.name ?? 'no stage');
  const progress = page.getByRole('progressbar');
  await expect(progress).toHaveAttribute('value', String(merged.length));
  await expect(progress).toHaveAttribute('max', String(stages.length));
  const [, next = 'no next step'] =
    /^\*\*הבא בתור:\*\* ([^.(]+)/m.exec(document('STATUS.md')) ?? [];
  await expect(page.getByRole('heading', { name: 'הצעד הבא' })).toBeVisible();
  await expect(region(page, 'איפה אנחנו')).toContainText(next.trim());
  const blocked = /^## מה חסום[^\n]*\n([\s\S]*?)(?=^## )/m.exec(document('STATUS.md'))?.[1] ?? '';
  // Without the two lines of the header.
  const rows = blocked.split('\n').filter((line) => line.startsWith('|')).length - 2;
  await expect(region(page, 'מה חסום').getByRole('listitem')).toHaveCount(rows);
  // The date is the one in the document.
  const [, date = ''] = /^עודכן: \d{4}-\d{2}-(\d{2})$/m.exec(document('STATUS.md')) ?? [];
  await expect(page.getByText(`מקור: ${put('docs/STATUS.md')}`).first()).toContainText(
    String(Number(date)),
  );

  // The two places for a manager say what the difference is.
  await expect(page.getByText('את האנשים שמשתמשים באפליקציה מנהלים במקום אחר')).toBeVisible();
  await page.getByRole('link', { name: 'דשבורד' }).click();
  await expect(page.getByText('את התקדמות הפיתוח רואים במקום אחר')).toBeVisible();
});

test('every stage is there, with what was checked and where to read more', async ({
  page,
  request,
}) => {
  await page.goto('/project/stages');
  for (const { number, name, state } of stages) {
    const stage = page.locator(`#stage-${number}`);
    await expect(stage.getByRole('heading', { level: 2 })).toContainText(name);
    if (state === 'מתוכננת') {
      await expect(stage).toContainText('העבודה עוד לא התחילה');
      continue;
    }
    // The goal is from this document, so its source is seen before anything is opened.
    const file = `docs/learn/${number.padStart(2, '0')}.md`;
    await expect(stage.getByText(`מקור: ${put(file)}`)).toBeVisible();
    await stage.getByText('מה נבנה ומה נבדק').click();
    await expect(stage.getByRole('heading', { name: 'מה לא נבדק' })).toBeVisible();
    const lesson = await stage.getByRole('link', { name: 'לשיעור' }).getAttribute('href');
    expect((await request.get(lesson ?? '')).status(), lesson ?? '').toBe(200);
  }
});

test('every link inside the site leads to a page, and to a place in it', async ({
  page,
  request,
}) => {
  test.slow();
  const seen = new Set<string>();
  const waiting = PAGES.map(([path]): string => path);
  while (waiting.length > 0) {
    const path = waiting.pop() ?? '';
    if (seen.has(path)) continue;
    seen.add(path);
    const answer = await request.get(path);
    expect(answer.status(), path).toBe(200);
    if (!/^\/(project|learn)/.test(path)) continue;
    const links = [...(await answer.text()).matchAll(/href="(\/(?:project|learn)[^"]*)"/g)];
    waiting.push(...links.map(([, href = '']) => href.replace(/#.*$/, '')));
  }
  expect(seen.size).toBeGreaterThan(25);

  // Also tasks that are done, which the list does not show at first.
  const anchors = new Set<string>();
  for (const path of ['/project', '/project/control', '/project/tasks']) {
    await page.goto(path);
    const links = await page
      .locator('a[href*="#task-"]')
      .evaluateAll((all) => all.map((link) => link.getAttribute('href') ?? ''));
    for (const link of links) anchors.add(link);
  }
  for (const link of anchors) {
    await page.goto('/');
    await page.goto(link);
    await expect(page.locator(`#${link.split('#')[1] ?? ''}`), link).toBeInViewport();
  }
});

test('a link to a task that is done shows it, until the filter is changed', async ({ page }) => {
  await page.goto('/project/tasks');
  await expect(task(page, '1')).toHaveCount(0);
  await task(page, '10').getByText('צעדים, פרטים והערה').click();
  await task(page, '10')
    .getByRole('link', { name: `משימה ${put(1)}` })
    .first()
    .click();
  await expect(task(page, '1')).toBeInViewport();
  await expect(task(page, '1')).toContainText('בוצעה');
  // The number is of what the filter shows, without the task that the link added.
  await expect(page.getByRole('status').filter({ hasText: 'מוצגות' })).toHaveText(
    `מוצגות: ${put(open.length)}`,
  );
  await page.getByLabel('מה להציג').selectOption({ label: 'אפשר לעשות עכשיו' });
  await expect(task(page, '1')).toHaveCount(0);
});

test('a task says why, how and what it opens, and the list can be filtered', async ({ page }) => {
  await page.goto('/project/tasks');
  const found = page.getByRole('status').filter({ hasText: 'מוצגות' });
  await expect(found).toHaveText(`מוצגות: ${put(open.length)}`);

  const first = task(page, '23');
  await expect(first).toContainText('אפשר מהאייפון');
  await first.getByText('צעדים, פרטים והערה').click();
  await expect(first.getByRole('heading', { name: 'צעדים' })).toBeVisible();
  await expect(first).toContainText('שום דבר. אפשר להתחיל.');
  await expect(first.getByRole('link', { name: `משימה ${put(24)}` })).toBeVisible();
  await expect(
    task(page, '24')
      .getByRole('link', { name: `משימה ${put(23)}` })
      .first(),
  ).toBeVisible();

  await page.getByLabel('מאיפה').selectOption({ label: 'רק מה שאפשר מהאייפון' });
  await expect(found).toHaveText(`מוצגות: ${put(open.filter(({ isPhone }) => isPhone).length)}`);
  await page.getByLabel('מה להציג').selectOption({ label: 'אפשר לעשות עכשיו' });
  await expect(task(page, '23')).toBeVisible();
  await expect(task(page, '24')).toHaveCount(0);
  await page.getByLabel('מה להציג').selectOption({ label: 'מחכות למשימה אחרת' });
  await expect(task(page, '23')).toHaveCount(0);
  await expect(task(page, '24')).toBeVisible();
  await page.getByLabel('מה להציג').selectOption({ label: 'בוצעו' });
  await expect(task(page, '1')).toBeVisible();

  // Nothing fits, and there is a way back.
  await page.getByLabel('מה להציג').selectOption({ label: 'סימנתי שעשיתי' });
  await expect(page.getByText('אין משימות שמתאימות לסינון הזה.')).toBeVisible();
  await button(page, 'כל הפתוחות').click();
  await expect(found).toHaveText(`מוצגות: ${put(open.length)}`);
});

test('a mark and a note stay on this device', async ({ page }) => {
  await page.goto('/project/tasks');
  await expect(page.getByRole('note').filter({ hasText: 'הם לא מעדכנים את Claude' })).toBeVisible();
  const first = task(page, '23');
  await first.getByRole('button', { name: 'עשיתי' }).click();
  await first.getByText('צעדים, פרטים והערה').click();
  await first.getByLabel('ההערה שלי').fill('לבדוק מחר');

  await page.reload();
  await expect(first).toContainText('סימנת שעשית');
  await expect(first).toContainText('לבדוק מחר');
  await page.goto('/project');
  await expect(region(page, 'מחכה לך עכשיו').getByText('סימנת שעשית')).toHaveCount(1);

  await page.goto('/project/tasks');
  await first.getByRole('button', { name: 'ביטול הסימון' }).click();
  await page.reload();
  await expect(first).toContainText('לבדוק מחר');
  await expect(first).not.toContainText('סימנת שעשית');
});

test('says so when the browser refuses to keep a mark, and starts again from broken data', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('project.tasks', '{"23":{"done":"yes"},"10":{"done":true,"note":""}}');
    localStorage.setItem('learn.finished', 'not json');
  });
  await page.goto('/learn');
  await expect(page.getByText(`סיימת ${put(0)} מתוך`)).toBeVisible();
  await page.goto('/project/tasks');
  const first = task(page, '23');
  await expect(first.getByRole('button', { name: 'עשיתי' })).toBeVisible();
  await expect(task(page, '10')).toContainText('סימנת שעשית');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await first.getByRole('button', { name: 'עשיתי' }).click();
  await expect(first.getByRole('alert')).toContainText('הדפדפן לא הצליח לשמור');
  await expect(first).not.toContainText('סימנת שעשית');
});

test('the control screen says what is known, and never hides what is not', async ({ page }) => {
  await page.goto('/project/control');
  const services = region(page, 'שירותים').getByRole('listitem');
  await expect(services).toHaveCount(
    (document('SYSTEM-MAP.md').split('## שירותים')[1]?.split('\n## ')[0] ?? '')
      .split('\n')
      .filter((line) => line.startsWith('|')).length - 2,
  );
  for (const name of ['פיתוח', 'הדגמה', 'ניסוי', 'ייצור']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  for (const name of ['ידוע ולא תוקן', 'סיכוני אבטחה פתוחים', 'מה לא נבדק באבטחה']) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
  // What nobody checked has a word of its own.
  await expect(region(page, 'בדיקות').getByText('לא נבדק').first()).toBeVisible();
  await expect(
    region(page, 'שירותים').getByRole('listitem').filter({ hasText: 'התראות על פרצות' }),
  ).toContainText('לא ידוע');
  await expect(page.getByText(/^מקור: .docs\/.+ עודכן: .\d/)).toHaveCount(5);
});

test('a finished lesson is counted, also after the page is opened again', async ({ page }) => {
  await page.goto('/learn');
  // One for each numbered package, and one for each part of the system.
  const lessons = [
    ...readdirSync('docs/learn').filter((name) => /^\d+\.md$/.test(name)),
    ...readdirSync('docs/learn/systems'),
  ].length;
  const finished = (count: number) =>
    `סיימת ${put(count)} מתוך ${put(lessons)} שיעורים. נשארו ${put(lessons - count)}.`;
  const progress = page.getByRole('status').filter({ hasText: 'סיימת' });
  await expect(progress).toHaveText(finished(0));
  await page.getByRole('main').getByRole('listitem').first().getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'איך להסביר ב-30 שניות' })).toBeVisible();

  const question = page.locator('details').first();
  await expect(question.getByRole('paragraph').last()).toBeHidden();
  await question.locator('summary').click();
  await expect(question.getByRole('paragraph').last()).toBeVisible();

  await button(page, 'סיימתי את השיעור').click();
  await expect(button(page, 'לסמן שלא סיימתי')).toBeVisible();
  await page.goto('/learn');
  await expect(progress).toHaveText(finished(1));
  await page.reload();
  await expect(progress).toHaveText(finished(1));
});

test('the map opens the lesson of a part, also from the keyboard', async ({ page }) => {
  await page.goto('/learn/map');
  // A screen reader hears a list of links, and not a drawing.
  const part = page.getByRole('main').getByRole('listitem').getByRole('link').first();
  await expect(part).toHaveAccessibleName(/\S/);
  await part.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/learn\/[a-z-]+$/);
  await expect(page.getByRole('heading', { name: 'מה זה', exact: true })).toBeVisible();

  await page.goto('/learn/map');
  await expect(
    page.getByRole('heading', { name: 'הדרך של שינוי אחד, מהרעיון עד המשתמש' }),
  ).toBeVisible();
  expect(await page.locator('ol.numbered > li').count()).toBeGreaterThanOrEqual(5);
});

test('a word is found in the glossary, and a missing one is explained', async ({ page }) => {
  await page.goto('/learn/glossary');
  const search = page.getByLabel('חיפוש מילה');
  await search.fill('ci');
  await expect(page.getByRole('main').getByRole('listitem').first()).toContainText('CI');
  await search.fill('אבגדה');
  await expect(page.getByText('המילה הזאת לא במילון')).toBeVisible();
  await button(page, 'ניקוי החיפוש').click();
  await expect(page.getByRole('main').getByRole('listitem')).not.toHaveCount(0);
});

test('there is a script of five minutes, and questions to practise', async ({ page }) => {
  await page.goto('/learn/practice');
  await expect(page.getByRole('heading', { name: /^דקה \d/ })).toHaveCount(5);
  const question = page.locator('details').first();
  await question.locator('summary').click();
  await expect(question.getByRole('paragraph').first()).toBeVisible();
});

test('a lesson that does not exist is not found', async ({ page }) => {
  for (const name of ['nothing', 'toString', '99']) {
    expect((await page.goto(`/learn/${name}`))?.status()).toBe(404);
  }
});

for (const locale of ['he', 'en'] as const) {
  test(`everyone can use every screen of the project site, ${locale}`, async ({
    page,
    context,
    baseURL,
  }) => {
    test.setTimeout(240_000);
    await context.addCookies([{ name: 'locale', value: locale, url: baseURL ?? '' }]);
    for (const [path, name] of PAGES) {
      await page.goto(path);
      const content = page.getByText('The content is in Hebrew only.');
      await expect(content).toHaveCount(locale === 'en' ? 1 : 0);
      // With everything that is folded, because that is most of the text.
      await expectAccessible(page, { name });
      await page.locator('details').evaluateAll((all) => {
        for (const one of all) one.setAttribute('open', '');
      });
      await expectAccessible(page, name === 'project-tasks' ? { name: `${name}-open` } : {});
    }
    await page.goto('/learn/glossary');
    await page.getByRole('main').getByRole('textbox').fill('qqqq');
    await expectAccessible(page, { name: 'learn-glossary-empty' });
  });
}

for (const locale of ['he', 'en'] as const) {
  test(`every look works on the design page and on real pages, ${locale}`, async ({
    page,
    context,
    baseURL,
  }) => {
    test.slow();
    await context.addCookies([{ name: 'locale', value: locale, url: baseURL ?? '' }]);
    const isHebrew = locale === 'he';
    const label = (name: string) => `${isHebrew ? 'ערכת עיצוב' : 'Design theme'}: ${put(name)}`;
    let last = isHebrew ? 'מדויק' : 'Precise';
    for (const [look, name, font] of [
      ['bold', isHebrew ? 'נועז' : 'Bold', 'Karantina'],
      ['friendly', isHebrew ? 'ידידותי' : 'Friendly', 'Fredoka'],
    ] as const) {
      await page.goto('/project/design');
      await button(page, label(last)).click();
      await page.getByRole('menuitemradio', { name, exact: true }).click();
      await expect(button(page, label(name))).toBeVisible();
      last = name;
      await expect(page.locator('html')).toHaveAttribute('data-look', look);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', RegExp(font));
      await expectAccessible(page, { name: `project-design-${look}` });
      for (const [path, picture] of [
        ['/project', 'project'],
        ['/project/tasks', 'project-tasks'],
        ['/dashboard/users', 'dashboard-users'],
      ] as const) {
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('data-look', look);
        await expectAccessible(page, { name: `${picture}-${look}`, desktop: true });
      }
    }
  });
}

test('a look that does not exist changes nothing', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'look', value: '"><script>', url: baseURL ?? '' }]);
  await page.goto('/project/design');
  await expect(page.locator('html')).toHaveAttribute('data-look', 'precise');
});

test('the menu, the tabs and the windows work with a keyboard', async ({ page }) => {
  await page.goto('/project/design');
  await button(page, 'תפריט פעולות').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem').last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(button(page, 'תפריט פעולות')).toBeFocused();

  await page.getByRole('tab').first().focus();
  // From right to left, the next one is on the left.
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab').nth(1)).toBeFocused();

  for (const [name, role] of [
    ['פתיחת חלון נשלף', 'dialog'],
    ['פתיחת חלון אישור', 'alertdialog'],
  ] as const) {
    await button(page, name).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole(role)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole(role)).toHaveCount(0);
    await expect(button(page, name)).toBeFocused();
  }
});

test('a window moves only for someone who did not ask for less movement', async ({ page }) => {
  await page.goto('/project/design');
  for (const [reducedMotion, times] of [
    ['reduce', ['0s']],
    ['no-preference', ['0.18s', '0.18s']],
  ] as const) {
    await page.emulateMedia({ reducedMotion });
    for (const [name, role] of [
      ['פתיחת חלון נשלף', 'dialog'],
      ['פתיחת חלון אישור', 'alertdialog'],
    ] as const) {
      await button(page, name).click();
      await expect(page.getByRole(role)).toHaveCSS('transition-duration', times.join(', '));
      await page.keyboard.press('Escape');
      await expect(page.getByRole(role)).toHaveCount(0);
    }
  }
});

test('a press on the button of an open menu closes it', async ({ page }) => {
  await page.goto('/project/design');
  const menu = page.getByRole('menu');
  await button(page, 'תפריט פעולות').click();
  await expect(menu).toBeVisible();
  await button(page, 'תפריט פעולות').click();
  await expect(menu).toHaveCount(0);
  await button(page, 'תפריט פעולות').click();
  await page.getByRole('heading', { level: 1 }).click();
  await expect(menu).toHaveCount(0);
});
