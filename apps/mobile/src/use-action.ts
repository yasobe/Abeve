import { AuthProblemError, reportProblem, type PlainMessageKey } from '@repo/shared';
import { useState } from 'react';
import { useConnection } from './connection';

/** Runs one action at a time, and keeps what went wrong as the name of a text. */
export function useAction() {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<PlainMessageKey | null>(null);
  const { isOnline } = useConnection();

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      const kind = error instanceof AuthProblemError ? error.problem : 'unknown';
      if (kind === 'unknown') reportProblem('An action failed', error);
      setProblem(kind === 'unknown' && !isOnline ? 'problem.offline' : `problem.${kind}`);
    } finally {
      setIsBusy(false);
    }
  };
  return { isBusy, problem, setProblem, run };
}
