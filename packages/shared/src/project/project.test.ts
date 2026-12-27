/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { documentOf, readProject, SYSTEMS, wordsOf, type Block, type Documents } from './index';

// The real documents, so a mistake in one of them fails here and not on the website.
const files = import.meta.glob<string>('../../../../docs/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const documents: Documents = Object.fromEntries(
  Object.entries(files).map(([path, text]) => [path.replace(/^.*\/docs\//, ''), text]),
);
const project = readProject(documents);

/** The same documents after one change, which has to find something to change. */
function changed(path: string, from: string | RegExp, to: string): Documents {
  const before = documents[path] ?? '';
  const after = before.replace(from, to);
  expect(after, `nothing to change in ${path}`).not.toBe(before);
  return { ...documents, [path]: after };
}
const reading = (path: string, from: string | RegExp, to: string) => () =>
  readProject(changed(path, from, to));

const wordsIn = (blocks: readonly Block[]): string =>
  blocks
    .map((block) => {
      if (block.kind === 'paragraph') return wordsOf(block.children);
      if (block.kind === 'list') return block.items.map(wordsIn).join('\n');
      return '';
    })
    .join('\n');

describe('the real documents', () => {
  it('there is a lesson for every system, and for every stage that was built', () => {
    expect(SYSTEMS).toHaveLength(10);
    const slugs = project.lessons.map(({ slug }) => slug);
    expect(slugs).toEqual(expect.arrayContaining([...SYSTEMS]));
    expect(project.stages.length).toBeGreaterThanOrEqual(14);
    for (const { number, state, work } of project.stages) {
      if (state !== 'planned') expect(slugs, `stage ${number}`).toContain(work?.lesson);
    }
  });

  it.each(project.lessons)(
    'the lesson $slug has all its parts',
    ({ sections, questions, source }) => {
      const titles = sections.map(({ title }) => title);
      expect(titles.slice(0, 5)).toEqual([
        'מה זה',
        'למה צריך את זה',
        'מה קורה בלי זה',
        'דוגמה מהפרויקט',
        'איך להסביר ב-30 שניות',
      ]);
      // At the speed of speech, 30 seconds are about 75 words.
      const speech = wordsIn(sections[4]?.blocks ?? []).split(/\s+/);
      expect(speech.length).toBeGreaterThan(15);
      expect(speech.length).toBeLessThanOrEqual(75);
      expect(questions).toHaveLength(3);
      expect(source.updated).not.toBeNull();
    },
  );

  it.each(project.stages.filter(({ work }) => work !== null))(
    'stage $number says what was built, checked and not checked',
    ({ goal, work, state, request }) => {
      expect(wordsOf(goal)).not.toBe('');
      for (const part of [work?.built, work?.checked, work?.unchecked]) {
        expect(part?.length).toBeGreaterThan(0);
      }
      if (state === 'merged') {
        expect(request?.url).toMatch(/^https:\/\/github\.com\/yasobe\/Abeve\/pull\/\d+$/);
      }
    },
  );

  it('every link between documents leads to one that exists', () => {
    const links = Object.entries(documents).flatMap(([path, text]) =>
      [...text.matchAll(/\]\(([^)\s]+\.md)(?:#[^)]*)?\)/g)].map(([, href]) => ({
        path,
        document: documentOf(path, href ?? ''),
      })),
    );
    expect(links.length).toBeGreaterThan(50);
    const broken = links.filter(
      ({ document }) => document !== null && !document.startsWith('..') && !(document in documents),
    );
    expect(broken).toEqual([]);
  });

  it('a task that waits for nothing is ready, and it says what it opens', () => {
    const byNumber = (number: number) => project.tasks.find((task) => task.number === number);
    expect(byNumber(23)).toMatchObject({ needs: [], isReady: true, iphone: 'yes' });
    expect(byNumber(23)?.opens).toContain(24);
    expect(byNumber(24)).toMatchObject({ needs: [[23]], isReady: false });
    // One of two is enough, or both are needed.
    expect(byNumber(13)?.needs).toEqual([[12], [24]]);
    expect(byNumber(14)?.needs).toEqual([[4, 13]]);
    // It waits for a task that is done.
    expect(byNumber(10)).toMatchObject({ needs: [[1]], isReady: true });
  });
});

describe('what is not known is said, and never shown as fine', () => {
  it('a document without a date', () => {
    const { sources } = readProject(changed('STATUS.md', /^עודכן: .*$/m, ''));
    expect(sources.status.updated).toBeNull();
  });

  it.each(['', 'לא ידוע'])('a state that says "%s"', (word) => {
    const stage = readProject(changed('STATUS.md', '| מוזגה | [בקשה 4]', `| ${word} | [בקשה 4]`));
    expect(stage.stages[0]?.state).toBe('unknown');
    const service = readProject(changed('SYSTEM-MAP.md', '| מחובר |', `| ${word} |`));
    expect(service.services[0]?.state).toBe('unknown');
    const check = readProject(changed('STATUS.md', '| עברה |', `| ${word} |`));
    expect(check.checks[0]?.result).toBe('unknown');
    const facts = readProject(
      changed('HUMAN-TASKS.md', '**אפשר מהאייפון:** כן.', `**אפשר מהאייפון:** ${word}`),
    );
    expect(facts.tasks[0]?.iphone).toBe('unknown');
  });

  it('a word that nobody defined is a mistake', () => {
    expect(reading('STATUS.md', '| מוזגה |', '| כמעט |')).toThrow('כמעט');
    expect(reading('SYSTEM-MAP.md', '| מחובר |', '| toString |')).toThrow('toString');
  });
});

describe('documents that do not agree stop the build', () => {
  it.each([
    ['a name of a stage', 'STATUS.md', '| שלד הריפו |', '| שלד אחר |', 'stage 2 is "שלד אחר"'],
    ['a missing number', 'STATUS.md', /^\| 3 \|.*\n/m, '', 'stage 4 is in place 3'],
    ['a merge without a link', 'STATUS.md', /\[בקשה 4\]\([^)]*\)/, '', 'pull request'],
    ['a plan that was built', 'STATUS.md', 'בנויה, לא מוזגה', 'מתוכננת', 'only planned'],
    [
      'a stage without a lesson',
      'STATUS.md',
      '\n\n**הבא בתור:**',
      '\n| 99 | חבילה חדשה | בנויה, לא מוזגה | | הערה |\n\n**הבא בתור:**',
      'needs a lesson',
    ],
    [
      'one number for two tasks',
      'HUMAN-TASKS.md',
      '### 24.',
      '### 23.',
      'two tasks have the number 23',
    ],
    ['a task that does not exist', 'learn/11.md', 'משימה 23', 'משימה 99', 'task 99'],
    ['one of many tasks', 'HUMAN-TASKS.md', 'משימות 4 ו-13', 'משימות 4 ו-98', 'task 98'],
    [
      'a task that waits for itself',
      'HUMAN-TASKS.md',
      '**תלוי ב:** אין',
      '**תלוי ב:** משימה 24',
      'waits for itself',
    ],
    [
      'a step that waits for something done',
      'STATUS.md',
      'האישור שלך (משימה 23)',
      'האישור שלך (משימה 1)',
      'task 1, which is done',
    ],
    [
      'an environment that the code does not know',
      'environments.md',
      '`staging` |',
      '`demo` |',
      'the environments are',
    ],
    [
      'a system without a place on the map',
      'SYSTEM-MAP.md',
      'learn/systems/jobs.md',
      'learn/systems/app.md',
      'jobs is not on the map',
    ],
    ['another title in the glossary', 'learn/glossary.md', '[האתר]', '[אתר]', 'another title'],
    ['a word that is explained twice', 'learn/glossary.md', '| CI |', '| API |', 'twice'],
  ])('%s', (_name, path, from, to, problem) => {
    expect(reading(path, from, to)).toThrow(problem);
  });

  it('a lesson that belongs to no stage', () => {
    const extra = { ...documents, 'learn/99.md': documents['learn/11.md'] ?? '' };
    expect(() => readProject(extra)).toThrow('the lesson 99 belongs to no stage');
  });
});

describe('a document that is not built as expected stops the build', () => {
  it.each([
    [
      'a lesson without a part',
      'learn/systems/app.md',
      '## מה קורה בלי זה',
      '## אחרת',
      'מה קורה בלי זה',
    ],
    ['two questions', 'learn/systems/app.md', /^3\. .*$/gm, '', 'questions'],
    [
      'a question without an answer',
      'learn/systems/app.md',
      /^3\. .*(?=\n\n<\/details>)/m,
      '',
      'no answer',
    ],
    ['a table with other columns', 'STATUS.md', '| הערה |', '| עוד |', 'columns'],
    ['a fact that nobody shows', 'HUMAN-TASKS.md', '**בינתיים:**', '**בנתיים:**', 'does not show'],
    [
      'a dependency without a number',
      'HUMAN-TASKS.md',
      '**תלוי ב:** אין',
      '**תלוי ב:** משהו',
      'משהו',
    ],
    [
      'HTML',
      'learn/systems/app.md',
      '## למה',
      '<img src=x onerror=alert(1)>\n\n## למה',
      'cannot show',
    ],
    ['HTML inside a line', 'STATUS.md', '**הבא בתור:** ', '**הבא בתור:** <b>x</b> ', 'cannot show'],
    [
      'a link that runs code',
      'STATUS.md',
      '**הבא בתור:** ',
      '**הבא בתור:** [x](javascript:alert) ',
      'unsafe',
    ],
    [
      'a link that changes the site without saying so',
      'STATUS.md',
      '**הבא בתור:** ',
      '**הבא בתור:** [x](//a.b/c) ',
      'unsafe',
    ],
    [
      'a link without encryption',
      'STATUS.md',
      '**הבא בתור:** ',
      '**הבא בתור:** [x](http://a.b) ',
      'unsafe',
    ],
  ])('%s', (_name, path, from, to, problem) => {
    expect(reading(path, from, to)).toThrow(problem);
  });

  it('a document that is missing', () => {
    expect(() => readProject({ 'STATUS.md': 'x' })).toThrow(
      'HUMAN-TASKS.md: the document is missing',
    );
  });
});

it('a link opens a page of the site when there is one, and otherwise GitHub', () => {
  const link = (href: string) =>
    JSON.stringify(
      readProject(changed('STATUS.md', '**הבא בתור:** ', `**הבא בתור:** [x](${href}) `)).next,
    );
  expect(link('HUMAN-TASKS.md')).toContain('"/project/tasks"');
  expect(link('learn/systems/app.md')).toContain('"/learn/app"');
  expect(link('learn/04.md')).toContain('"/learn/04"');
  expect(link('backup.md#x')).toContain(
    '"https://github.com/yasobe/Abeve/blob/claude/tick-futures-app/docs/backup.md"',
  );
  expect(link('https://a.b/c.md')).toContain('"https://a.b/c.md"');
});
