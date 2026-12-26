'use client';

import { useSyncExternalStore } from 'react';
import { z } from 'zod';

/** What a person marks on the project site. It stays in this browser, and nobody else sees it. */

const NOTE_MAX = 500;
const markSchema = z.object({ done: z.boolean(), note: z.string().max(NOTE_MAX) });
type Mark = z.infer<typeof markSchema>;
const NO_MARK: Mark = { done: false, note: '' };

function createStored<Value>(key: string, schema: z.ZodType<Value>, empty: Value) {
  const listeners = new Set<() => void>();
  let last: { text: string | null; value: Value } = { text: null, value: empty };

  const read = (): Value => {
    let text: string | null = null;
    try {
      text = localStorage.getItem(key);
    } catch {
      // The browser does not allow it, for example in private mode. `write` says so.
    }
    // The same value for the same text, because React compares them.
    if (text !== last.text) last = { text, value: parse(text) };
    return last.value;
  };
  const parse = (text: string | null): Value => {
    if (text === null) return empty;
    try {
      return schema.parse(JSON.parse(text));
    } catch {
      return empty;
    }
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    // Another tab.
    window.addEventListener('storage', listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', listener);
    };
  };
  return {
    read,
    use: () => useSyncExternalStore(subscribe, read, () => empty),
    /** Answers whether it was kept. */
    write: (value: Value): boolean => {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        return false;
      }
      for (const listener of listeners) listener();
      return true;
    },
  };
}

const marks = createStored<Record<string, Mark>>(
  'project.tasks',
  // One broken mark does not lose the others.
  z.record(z.string(), markSchema.catch(NO_MARK)),
  {},
);
const finished = createStored<readonly string[]>('learn.finished', z.array(z.string()), []);

export function useMarks() {
  const all = marks.use();
  return (task: number): Mark => all[task] ?? NO_MARK;
}

export function saveMark(task: number, change: Partial<Mark>): boolean {
  const all = marks.read();
  const mark = { ...(all[task] ?? NO_MARK), ...change };
  return marks.write({ ...all, [task]: { ...mark, note: mark.note.slice(0, NOTE_MAX) } });
}

export const useFinished = finished.use;

export function saveFinished(lesson: string, isFinished: boolean): boolean {
  const others = finished.read().filter((slug) => slug !== lesson);
  return finished.write(isFinished ? [...others, lesson] : others);
}

const never = () => () => undefined;
/** False on the server and in the first moment of a page, before this browser was asked. */
export const useIsAsked = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
