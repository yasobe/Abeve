import { z } from 'zod';
import { APP_ENVS } from '../env';
import type { Block, Inline } from './markdown';

/** What the project site shows. Everything in it is read from `docs`, and nothing is written twice. */

const inlinesSchema = z.array(z.custom<Inline>()).min(1);
const blocksSchema = z.array(z.custom<Block>());
const filledSchema = blocksSchema.min(1);
const numberSchema = z.int().positive();
const textSchema = z.string().trim().min(1);

/** The systems that a person must be able to explain. A lesson for each one has to exist. */
export const SYSTEMS = [
  'github',
  'website',
  'app',
  'database',
  'sign-in',
  'permissions',
  'jobs',
  'tests',
  'environments',
  'deployment',
] as const;

export const sourceSchema = z.object({
  path: textSchema,
  /** `null` when the document does not say. The site then says that it is not known. */
  updated: z.iso.date().nullable(),
});
export type Source = z.infer<typeof sourceSchema>;

export const lessonSchema = z.object({
  slug: textSchema,
  title: textSchema,
  source: sourceSchema,
  goal: inlinesSchema.nullable(),
  sections: z.array(z.object({ title: textSchema, blocks: filledSchema })).min(5),
  /** Three questions, because more would not be answered on a phone. */
  questions: z.array(z.object({ question: inlinesSchema, answer: filledSchema })).length(3),
});
export type Lesson = z.infer<typeof lessonSchema>;

export const STAGE_STATES = ['merged', 'built', 'planned', 'unknown'] as const;
export const stageSchema = z
  .object({
    number: numberSchema,
    name: textSchema,
    state: z.enum(STAGE_STATES),
    request: z.object({ label: textSchema, url: z.url({ protocol: /^https$/ }) }).nullable(),
    note: inlinesSchema.nullable(),
    goal: inlinesSchema,
    /** `null` while the stage is only planned: nothing was built, and there is nothing to learn yet. */
    work: z
      .object({
        lesson: textSchema,
        source: sourceSchema,
        built: filledSchema,
        checked: filledSchema,
        unchecked: filledSchema,
      })
      .nullable(),
  })
  .refine(({ state, request }) => state !== 'merged' || request !== null, {
    error: 'a merged stage needs a link to its pull request',
  })
  .refine(({ state, work }) => state === 'planned' || work !== null, {
    error: 'a stage that was built needs a lesson',
  });
export type Stage = z.infer<typeof stageSchema>;

export const TASK_STATES = ['open', 'later', 'done', 'unknown'] as const;
export const IPHONE_ANSWERS = ['yes', 'partly', 'no', 'unknown'] as const;
export const taskSchema = z.object({
  number: numberSchema,
  title: textSchema,
  group: textSchema,
  state: z.enum(TASK_STATES),
  /** The whole line, when it says more than the state. */
  stateNote: inlinesSchema.nullable(),
  why: inlinesSchema,
  meanwhile: inlinesSchema,
  iphone: z.enum(IPHONE_ANSWERS),
  iphoneNote: inlinesSchema.nullable(),
  /** One of the groups is enough. In a group every task has to be done. */
  needs: z.array(z.array(numberSchema).min(1)),
  needsNote: inlinesSchema.nullable(),
  cost: inlinesSchema.nullable(),
  when: inlinesSchema.nullable(),
  steps: filledSchema,
  opens: z.array(numberSchema),
  isReady: z.boolean(),
});
export type Task = z.infer<typeof taskSchema>;

export const SERVICE_STATES = ['connected', 'substitute', 'off', 'unknown'] as const;
export const CHECK_RESULTS = ['passed', 'failed', 'unchecked', 'unknown'] as const;

export const projectSchema = z.object({
  sources: z.object({
    status: sourceSchema,
    tasks: sourceSchema,
    environments: sourceSchema,
    risks: sourceSchema,
    map: sourceSchema,
    glossary: sourceSchema,
    path: sourceSchema,
    practice: sourceSchema,
  }),
  stages: z.array(stageSchema).min(1),
  next: inlinesSchema,
  demo: inlinesSchema,
  blockers: z.array(
    z.object({ what: inlinesSchema, why: inlinesSchema, tasks: z.array(numberSchema).min(1) }),
  ),
  checks: z
    .array(z.object({ name: inlinesSchema, result: z.enum(CHECK_RESULTS), where: inlinesSchema }))
    .min(1),
  done: filledSchema,
  notYet: filledSchema,
  known: filledSchema,
  tasks: z.array(taskSchema).min(1),
  environments: z
    .array(
      z.object({
        name: textSchema,
        value: z.enum(APP_ENVS),
        facts: z.array(z.object({ name: inlinesSchema, value: inlinesSchema })).min(1),
      }),
    )
    .min(1),
  services: z
    .array(
      z.object({
        name: inlinesSchema,
        state: z.enum(SERVICE_STATES),
        note: inlinesSchema,
        tasks: z.array(numberSchema),
      }),
    )
    .min(1),
  risks: z
    .array(z.object({ what: inlinesSchema, level: inlinesSchema, plan: inlinesSchema }))
    .min(1),
  unchecked: filledSchema,
  lessons: z.array(lessonSchema).min(1),
  layers: z
    .array(
      z.object({
        name: textSchema,
        parts: z
          .array(z.object({ name: textSchema, what: inlinesSchema, lesson: textSchema }))
          .min(1),
      }),
    )
    .min(1),
  path: z
    .array(
      z.object({
        name: textSchema,
        what: inlinesSchema,
        who: inlinesSchema,
        lesson: textSchema,
      }),
    )
    .min(1),
  pathNote: blocksSchema,
  glossary: z
    .array(
      z.object({
        term: textSchema,
        meaning: textSchema,
        lesson: textSchema,
        lessonTitle: textSchema,
      }),
    )
    .min(1),
  practice: z.object({
    intro: filledSchema,
    script: z.array(z.object({ title: textSchema, blocks: filledSchema })).length(5),
    questions: z.array(z.object({ question: textSchema, answer: filledSchema })).min(5),
  }),
});
export type Project = z.infer<typeof projectSchema>;
