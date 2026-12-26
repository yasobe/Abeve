import type { MarkedToken, Token } from 'marked';
import { z } from 'zod';
import { findConflicts } from './conflicts';
import {
  DocumentError,
  isList,
  isTable,
  readTokens,
  splitAt,
  toBlocks,
  toInlines,
  wordsOf,
  type Inline,
  type Section,
} from './markdown';
import { projectSchema, SYSTEMS, type Project } from './model';

/** The text of each document, under its name inside `docs`. */
export type Documents = Readonly<Record<string, string>>;

const REPOSITORY = 'https://github.com/yasobe/Abeve/blob/claude/tick-futures-app/docs/';

/** The documents that have a page of their own. The others open on GitHub. */
const PAGES: Readonly<Record<string, string>> = {
  'STATUS.md': '/project',
  'HUMAN-TASKS.md': '/project/tasks',
  'learn/glossary.md': '/learn/glossary',
  'learn/change-path.md': '/learn/map',
  'learn/practice.md': '/learn/practice',
};

const UNKNOWN = 'לא ידוע';
const LESSON_SECTIONS = [
  'מה זה',
  'למה צריך את זה',
  'מה קורה בלי זה',
  'דוגמה מהפרויקט',
  'איך להסביר ב-30 שניות',
];
const QUESTIONS = 'שלוש שאלות הבנה';

/** Where a link leads, as a path inside `docs`. `null` for an address outside the repository. */
export function documentOf(path: string, href: string): string | null {
  if (/^[a-z]+:/i.test(href)) return null;
  const base = 'https://docs.invalid/';
  const address = new URL(href, base + path).href;
  // `//example.com` looks like a path, and leads to another site.
  return address.startsWith(base) ? address.slice(base.length).replace(/#.*$/, '') : null;
}

const lessonOf = (path: string) => /^learn\/(?:systems\/)?([\w-]+)\.md$/.exec(path)?.[1];

function linkFrom(path: string) {
  return (href: string) => {
    const document = documentOf(path, href);
    if (document === null) {
      // Anything else, such as `javascript:`, has no place in a document.
      if (!href.startsWith('https://')) throw new DocumentError(path, `the link ${href} is unsafe`);
      return href;
    }
    const page = PAGES[document];
    if (page !== undefined) return page;
    const lesson = lessonOf(document);
    return lesson === undefined ? REPOSITORY + document : `/learn/${lesson}`;
  };
}

/** One document, and the questions that are asked about it. */
function open(documents: Documents, path: string) {
  const text = documents[path];
  if (text === undefined) throw new DocumentError(path, 'the document is missing');
  const target = linkFrom(path);
  const { intro, sections } = splitAt(2, readTokens(text));
  const fail = (problem: string) => new DocumentError(path, problem);
  const inlines = (tokens: readonly Token[]) => toInlines(path, tokens, target);
  const blocks = (tokens: readonly Token[]) => toBlocks(path, tokens, target);
  const section = (title: string): Section => {
    const found = sections.filter((one) => one.title === title);
    if (found.length !== 1 || !found[0]) throw fail(`needs the part "${title}" exactly once`);
    return found[0];
  };
  return {
    path,
    intro,
    sections,
    fail,
    inlines,
    blocks,
    section,
    source: {
      path: `docs/${path}`,
      updated: /^עודכן: (\d{4}-\d{2}-\d{2})$/m.exec(text)?.[1] ?? null,
    },
    title: () => {
      const heading = intro.find((token) => token.type === 'heading');
      if (!heading) throw fail('needs a title');
      return wordsOf(inlines(heading.tokens));
    },
    /** What follows a bold label at the start of a paragraph. */
    labelled: (label: string): Inline[] | null => {
      for (const token of [...intro, ...sections.flatMap(({ tokens }) => tokens)]) {
        const found = token.type === 'paragraph' ? afterLabel(inlines(token.tokens)) : null;
        if (found?.label === label) return found.value;
      }
      return null;
    },
    /** The rows of a table, by the names of its columns. An empty cell is an empty list. */
    rows: (tokens: readonly MarkedToken[], columns: readonly string[]) => {
      const table = tokens.find(isTable);
      const names = table?.header.map((cell) => wordsOf(inlines(cell.tokens))) ?? [];
      if (!table || names.join('|') !== columns.join('|')) {
        throw fail(`needs a table with the columns ${columns.join(', ')}`);
      }
      return table.rows.map((row) => {
        const cells = row.map((cell) => inlines(cell.tokens));
        return (column: string) => cells[columns.indexOf(column)] ?? [];
      });
    },
  };
}
type OpenDocument = ReturnType<typeof open>;

/** `**label:** value`, as in the facts of a task. */
function afterLabel(children: readonly Inline[]): { label: string; value: Inline[] } | null {
  const [first, next, ...rest] = children;
  if (first?.kind !== 'strong') return null;
  const label = wordsOf(first.children);
  if (!label.endsWith(':')) return null;
  const value =
    next?.kind === 'text' ? [{ ...next, text: next.text.trimStart() }, ...rest] : [next, ...rest];
  return {
    label: label.slice(0, -1),
    value: value.filter((one) => one !== undefined).filter((one) => wordsOf([one]) !== ''),
  };
}

const orNull = (children: Inline[]) => (children.length === 0 ? null : children);
const numbersIn = (text: string) => (text.match(/\d+/g) ?? []).map(Number);

/** Turns a word of a document into a state. No word is not known, and a new word is a mistake. */
function choose<State extends string>(
  document: OpenDocument,
  words: Readonly<Record<string, State>>,
  text: string,
): State | 'unknown' {
  if (text === '' || text === UNKNOWN) return 'unknown';
  const state = Object.hasOwn(words, text) ? words[text] : undefined;
  if (state === undefined) {
    throw document.fail(`"${text}" is not one of: ${Object.keys(words).join(', ')}, ${UNKNOWN}`);
  }
  return state;
}

/** Splits "yes. And more" at the first period, so the first word can be a state. */
function firstWord(children: Inline[]): { word: string; note: Inline[] | null } {
  const text = wordsOf(children);
  const word = text.split('.')[0]?.trim() ?? '';
  return { word, note: text.replace(/\.$/, '').trim() === word ? null : children };
}

function lessonIn(document: OpenDocument, children: readonly Inline[]) {
  const link = children.find((child) => child.kind === 'link');
  const slug = link && /^\/learn\/([\w-]+)$/.exec(link.href)?.[1];
  if (!link || slug === undefined) throw document.fail('a row has no link to a lesson');
  return { slug, title: wordsOf(link.children) };
}

function readLesson(documents: Documents, path: string) {
  const document = open(documents, path);
  const { blocks, section, sections, fail } = document;
  for (const title of LESSON_SECTIONS) section(title);

  // Questions, and then the answers between two lines of HTML that GitHub folds.
  const [questions, answers, ...more] = section(QUESTIONS).tokens.filter(isList);
  const others = section(QUESTIONS).tokens.filter((token) => !isList(token));
  const isFolded = others.every(
    ({ type, raw }) =>
      type === 'html' &&
      /^(<details>\s*<summary>תשובות<\/summary>|<\/details>)$/.test(raw.trim().replace(/\n/g, '')),
  );
  if (!questions || !answers || more.length > 0 || others.length !== 2 || !isFolded) {
    throw fail(`"${QUESTIONS}" needs one list of questions and one of answers`);
  }
  if (questions.items.length !== answers.items.length) throw fail('a question has no answer');

  return {
    slug: lessonOf(path),
    title: document.title().replace(/^חבילה \d+: /, ''),
    source: document.source,
    goal: document.labelled('המטרה'),
    sections: sections
      .filter(({ title }) => title !== QUESTIONS)
      .map(({ title, tokens }) => ({ title, blocks: blocks(tokens) })),
    questions: questions.items.map((item, i) => ({
      question: blocks(item.tokens).flatMap((block) =>
        block.kind === 'paragraph' ? block.children : [],
      ),
      answer: blocks(answers.items[i]?.tokens ?? []),
    })),
  };
}
type ReadLesson = ReturnType<typeof readLesson>;

function readStages(status: OpenDocument, lessons: readonly ReadLesson[]) {
  const words = {
    מוזגה: 'merged',
    'בנויה, לא מוזגה': 'built',
    מתוכננת: 'planned',
  } as const;
  return status.rows(status.intro, ['מספר', 'חבילה', 'מצב', 'בקשה', 'הערה']).map((cell) => {
    const number = Number(wordsOf(cell('מספר')));
    const lesson = lessons.find(({ slug }) => slug === String(number).padStart(2, '0'));
    const part = (title: string) =>
      lesson?.sections.find((section) => section.title === title)?.blocks ?? [];
    const link = cell('בקשה').find((child) => child.kind === 'link');
    const note = orNull(cell('הערה'));
    return {
      number,
      name: wordsOf(cell('חבילה')),
      state: choose(status, words, wordsOf(cell('מצב'))),
      request: link ? { label: wordsOf(link.children), url: link.href } : null,
      note: lesson ? note : null,
      goal: lesson ? lesson.goal : note,
      work: lesson
        ? {
            lesson: lesson.slug,
            source: lesson.source,
            built: part('מה נבנה'),
            checked: part('מה נבדק'),
            unchecked: part('מה לא נבדק'),
          }
        : null,
    };
  });
}

function readTasks(document: OpenDocument) {
  const { fail, blocks } = document;
  const states = { פתוחה: 'open', 'לא עכשיו': 'later', בוצעה: 'done' } as const;
  const answers = { כן: 'yes', חלקית: 'partly', לא: 'no' } as const;

  const tasks = document.sections.flatMap((group) =>
    splitAt(3, group.tokens).sections.map(({ title, tokens }) => {
      const [, number, name] = /^(\d+)\. (.+)$/.exec(title) ?? [];
      const [first, ...steps] = tokens;
      if (number === undefined || !first || !isList(first)) {
        throw fail(`"${title}" needs a number, and a list of facts first`);
      }
      const facts = new Map(
        first.items.map((item) => {
          const [line] = blocks(item.tokens);
          const fact = line?.kind === 'paragraph' ? afterLabel(line.children) : null;
          if (!fact) throw fail(`a fact of task ${number} has no label`);
          return [fact.label, fact.value];
        }),
      );
      const take = (label: string) => {
        const value = facts.get(label) ?? [];
        facts.delete(label);
        return value;
      };
      const state = firstWord(take('מצב'));
      const iphone = firstWord(take('אפשר מהאייפון'));
      const needs = firstWord(take('תלוי ב'));
      const task = {
        number: Number(number),
        title: name,
        group: group.title,
        state: choose(document, states, state.word),
        stateNote: state.note,
        why: take('למה רק אתה'),
        meanwhile: take('בינתיים'),
        iphone: choose(document, answers, iphone.word),
        iphoneNote: iphone.note,
        needs: readNeeds(document, needs.word),
        needsNote: needs.note,
        cost: orNull(take('עלות')),
        when: orNull(take('מתי')),
        steps: blocks(steps),
      };
      if (facts.size > 0) throw fail(`task ${number} has facts that the site does not show`);
      return task;
    }),
  );

  const done = new Set(tasks.filter(({ state }) => state === 'done').map(({ number }) => number));
  return tasks.map((task) => ({
    ...task,
    opens: tasks
      .filter(({ needs }) => needs.some((group) => group.includes(task.number)))
      .map(({ number }) => number),
    isReady:
      task.needs.length === 0 || task.needs.some((group) => group.every((one) => done.has(one))),
  }));

  function readNeeds({ fail: stop }: OpenDocument, text: string): number[][] {
    if (text === 'אין') return [];
    const groups = text.split(' או ').map(numbersIn);
    if (groups.some((group) => group.length === 0)) {
      throw stop(`"${text}" does not say which task has to come first`);
    }
    return groups;
  }
}

function readEnvironments(document: OpenDocument) {
  const table = document.intro.find(isTable);
  if (!table) throw document.fail('needs a table of environments');
  const rows = table.rows.map((row) => row.map((cell) => document.inlines(cell.tokens)));
  return table.header.slice(1).map((header, i) => {
    const facts = rows.map(([name = [], ...values]) => ({ name, value: values[i] ?? [] }));
    const isValue = ({ name }: (typeof facts)[number]) => wordsOf(name).includes('APP_ENV');
    return {
      name: wordsOf(document.inlines(header.tokens)),
      value: wordsOf(facts.find(isValue)?.value ?? []),
      facts: facts.filter((fact) => !isValue(fact)),
    };
  });
}

function readControl(status: OpenDocument, map: OpenDocument, risks: OpenDocument) {
  const services = { מחובר: 'connected', 'תחליף מקומי': 'substitute', כבוי: 'off' } as const;
  const results = { עברה: 'passed', נכשלה: 'failed', 'לא נבדק': 'unchecked' } as const;
  return {
    checks: status
      .rows(status.section('מצב הבדיקות').tokens, ['בדיקה', 'תוצאה', 'איפה ומתי'])
      .map((cell) => ({
        name: cell('בדיקה'),
        result: choose(status, results, wordsOf(cell('תוצאה'))),
        where: cell('איפה ומתי'),
      })),
    services: map
      .rows(map.section('שירותים').tokens, ['שירות', 'מצב', 'פירוט', 'משימה'])
      .map((cell) => ({
        name: cell('שירות'),
        state: choose(map, services, wordsOf(cell('מצב'))),
        note: cell('פירוט'),
        tasks: numbersIn(wordsOf(cell('משימה'))),
      })),
    risks: risks
      .rows(risks.section('מה ידוע ולא תוקן').tokens, ['מה', 'חומרה', 'למה לא עכשיו, ומה עושים'])
      .map((cell) => ({
        what: cell('מה'),
        level: cell('חומרה'),
        plan: cell('למה לא עכשיו, ומה עושים'),
      })),
    unchecked: risks.blocks(risks.section('מה לא נבדק').tokens),
  };
}

function readLayers(map: OpenDocument) {
  const layers: { name: string; parts: { name: string; what: Inline[]; lesson: string }[] }[] = [];
  for (const cell of map.rows(map.section('החלקים').tokens, [
    'שכבה',
    'חלק',
    'מה הוא עושה',
    'שיעור',
  ])) {
    const name = wordsOf(cell('שכבה'));
    const part = {
      name: wordsOf(cell('חלק')),
      what: cell('מה הוא עושה'),
      lesson: lessonIn(map, cell('שיעור')).slug,
    };
    const layer = layers.at(-1);
    if (layer?.name === name) layer.parts.push(part);
    else layers.push({ name, parts: [part] });
  }
  return layers;
}

const isStageLesson = (path: string) => /^learn\/\d+\.md$/.test(path);

/**
 * Reads the documents, and stops at the first one that is not built as expected. After that it
 * stops when two documents say different things, so the site cannot be built from them.
 */
export function readProject(documents: Documents): Project {
  const status = open(documents, 'STATUS.md');
  const tasks = open(documents, 'HUMAN-TASKS.md');
  const environments = open(documents, 'environments.md');
  const risks = open(documents, 'security-review.md');
  const map = open(documents, 'SYSTEM-MAP.md');
  const glossary = open(documents, 'learn/glossary.md');
  const path = open(documents, 'learn/change-path.md');
  const practice = open(documents, 'learn/practice.md');
  const lessons = [
    ...SYSTEMS.map((name) => `learn/systems/${name}.md`),
    ...Object.keys(documents).filter(isStageLesson).sort(),
  ].map((lesson) => readLesson(documents, lesson));
  const parts = (title: string) =>
    splitAt(3, practice.section(title).tokens).sections.map((part) => ({
      title: part.title,
      blocks: practice.blocks(part.tokens),
    }));

  const result = projectSchema.safeParse({
    sources: {
      status: status.source,
      tasks: tasks.source,
      environments: environments.source,
      risks: risks.source,
      map: map.source,
      glossary: glossary.source,
      path: path.source,
      practice: practice.source,
    },
    stages: readStages(status, lessons),
    next: status.labelled('הבא בתור'),
    demo: status.labelled('גרסת הדגמה'),
    blockers: status
      .rows(status.section('מה חסום, ומחכה רק לך').tokens, ['מה', 'למה', 'משימה'])
      .map((cell) => ({
        what: cell('מה'),
        why: cell('למה'),
        tasks: numbersIn(wordsOf(cell('משימה'))),
      })),
    done: status.blocks(status.section('מה גמור').tokens),
    notYet: status.blocks(status.section('מה עדיין לא קיים, בכוונה').tokens),
    known: status.blocks(status.section('ידוע ולא תוקן').tokens),
    ...readControl(status, map, risks),
    tasks: readTasks(tasks),
    environments: readEnvironments(environments),
    lessons,
    layers: readLayers(map),
    path: path.rows(path.intro, ['שלב', 'מה קורה', 'מי עושה', 'שיעור']).map((cell) => ({
      name: wordsOf(cell('שלב')),
      what: cell('מה קורה'),
      who: cell('מי עושה'),
      lesson: lessonIn(path, cell('שיעור')).slug,
    })),
    pathNote: path.blocks(path.intro.slice(path.intro.findIndex(isTable) + 1)),
    glossary: glossary.rows(glossary.intro, ['מונח', 'מה זה', 'שיעור']).map((cell) => {
      const lesson = lessonIn(glossary, cell('שיעור'));
      return {
        term: wordsOf(cell('מונח')),
        meaning: wordsOf(cell('מה זה')),
        lesson: lesson.slug,
        lessonTitle: lesson.title,
      };
    }),
    practice: {
      intro: practice.blocks(practice.intro.slice(2)),
      script: parts('התסריט, חמש דקות'),
      questions: parts('שאלות שישאלו אותך').map(({ title, blocks }) => ({
        question: title,
        answer: blocks,
      })),
    },
  });
  if (!result.success) throw new DocumentError('docs', z.prettifyError(result.error));

  const conflicts = findConflicts(result.data, documents);
  if (conflicts.length > 0) throw new DocumentError('docs', conflicts.join('\n'));
  return result.data;
}
