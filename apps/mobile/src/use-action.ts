import { AuthProblemError, reportProblem, type PlainMessageKey } from '@repo/shared';
import { useState } from 'react';
import { useConnection } from './connection';

/** What to tell the person about an error. Reports it when nobody expected it. */
export function useProblemOf() {
  const { isOnline } = useConnection();
  return (error: unknown): PlainMessageKey => {
    const kind = error instanceof AuthProblemError ? error.problem : 'unknown';
    if (kind === 'unknown') reportProblem('An action failed', error);
    return kind === 'unknown' && !isOnline ? 'problem.offline' : `problem.${kind}`;
  };
}

/** Runs one action at a time, and keeps what went wrong as the name of a text. */
export function useAction() {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<PlainMessageKey | null>(null);
  const problemOf = useProblemOf();

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setIsBusy(false);
    }
  };
  return { isBusy, problem, setProblem, run };
}
