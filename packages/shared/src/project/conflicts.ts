import { APP_ENVS } from '../env';
import { wordsOf } from './markdown';
import { SYSTEMS, type Project } from './model';

/** Every place where one document says something that another one does not. Empty when they agree. */
export function findConflicts(
  project: Project,
  documents: Readonly<Record<string, string>>,
): string[] {
  const conflicts: string[] = [];
  const check = (isFine: boolean, problem: string) => {
    if (!isFine) conflicts.push(problem);
  };
  const twice = (values: readonly (string | number)[]) =>
    values.filter((value, i) => values.indexOf(value) !== i);

  const { stages, tasks, lessons, environments } = project;
  const task = new Map(tasks.map((one) => [one.number, one]));
  const lesson = new Map(lessons.map((one) => [one.slug, one]));

  for (const number of twice(tasks.map((one) => one.number))) {
    check(false, `two tasks have the number ${number}`);
  }
  stages.forEach(({ number, name, state, work }, i) => {
    check(number === i + 1, `stage ${number} is in place ${i + 1}`);
    if (work === null) return;
    check(state !== 'planned', `stage ${number} is only planned, but it has a lesson`);
    check(
      lesson.get(work.lesson)?.title === name,
      `stage ${number} is "${name}", but its lesson has another title`,
    );
  });
  for (const { slug } of lessons.filter((one) => /^\d+$/.test(one.slug))) {
    check(
      stages.some(({ work }) => work?.lesson === slug),
      `the lesson ${slug} belongs to no stage`,
    );
  }

  // Everything that waits for a task waits for one that exists and is not done.
  const waiting = [
    ...project.blockers.map((one) => ({ name: wordsOf(one.what), tasks: one.tasks })),
    ...project.services
      .filter(({ state }) => state !== 'connected')
      .map((one) => ({ name: wordsOf(one.name), tasks: one.tasks })),
    { name: 'the next step', tasks: mentionedIn(wordsOf(project.next)) },
  ];
  for (const { name, tasks: numbers } of waiting) {
    for (const number of numbers) {
      check(
        task.get(number)?.state !== 'done',
        `"${name}" waits for task ${number}, which is done`,
      );
    }
  }
  const numbers = [
    ...waiting.flatMap((one) => one.tasks),
    ...project.services.flatMap((one) => one.tasks),
    ...tasks.flatMap((one) => one.needs.flat()),
    ...Object.values(documents).flatMap(mentionedIn),
  ];
  for (const number of new Set(numbers)) {
    check(task.has(number), `task ${number} is mentioned, but does not exist`);
  }
  for (const { number } of tasks) {
    check(!waitsFor(number, number), `task ${number} waits for itself`);
  }

  const values = environments.map(({ value }) => value);
  check(
    [...values].sort().join() === [...APP_ENVS].sort().join(),
    `the environments are ${values.join(', ')}, but the code knows ${APP_ENVS.join(', ')}`,
  );

  const parts = project.layers.flatMap((layer) => layer.parts.map((part) => part.lesson));
  for (const system of SYSTEMS) {
    check(parts.includes(system), `the system ${system} is not on the map`);
  }
  for (const { term } of project.glossary.filter(
    ({ lesson: slug, lessonTitle }) => lesson.get(slug)?.title !== lessonTitle,
  )) {
    check(false, `the word "${term}" leads to a lesson with another title`);
  }
  for (const term of twice(project.glossary.map((one) => one.term))) {
    check(false, `the word "${term}" is twice in the glossary`);
  }
  for (const slug of [...parts, ...project.path.map((step) => step.lesson)]) {
    check(lesson.has(slug), `the lesson ${slug} does not exist`);
  }
  return conflicts;

  function waitsFor(from: number, wanted: number, seen = new Set<number>()): boolean {
    if (seen.has(from)) return false;
    seen.add(from);
    const next = task.get(from)?.needs.flat() ?? [];
    return next.includes(wanted) || next.some((one) => waitsFor(one, wanted, seen));
  }
}

/** The numbers in "משימה 4" and in "משימות 4, 5 ו-14". */
export function mentionedIn(text: string): number[] {
  const mentions = text.match(/משימ(?:ה|ות) \d+(?:(?:, | ו-| או )\d+)*/g) ?? [];
  return mentions.flatMap((mention) => (mention.match(/\d+/g) ?? []).map(Number));
}
