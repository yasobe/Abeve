import { reportProblem } from '@repo/shared';
import { useEffect, useState } from 'react';
import { useConnection } from './connection';

interface Loaded<Data> {
  /** Stays when a later attempt fails, so a person never loses what is already on the screen. */
  data: Data | null;
  status: 'loading' | 'ready' | 'failed';
}

/**
 * Loads data for a screen. It loads again after `retry`, when the internet comes back, and when
 * `visit` changes. Keep `load` the same between renders.
 */
export function useLoad<Data>(load: () => Promise<Data>, visit = 0) {
  const [state, setState] = useState<Loaded<Data>>({ data: null, status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const { reconnects } = useConnection();

  useEffect(() => {
    // Ignores a late answer after the screen closed or a newer attempt started.
    let isCurrent = true;
    load().then(
      (data) => {
        if (isCurrent) setState({ data, status: 'ready' });
      },
      (error: unknown) => {
        reportProblem('Loading failed', error);
        if (isCurrent) setState(({ data }) => ({ data, status: 'failed' }));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [load, visit, attempt, reconnects]);

  const retry = () => {
    setState(({ data }) => ({ data, status: 'loading' }));
    setAttempt((count) => count + 1);
  };
  const setData = (data: Data) => {
    setState({ data, status: 'ready' });
  };
  return { ...state, retry, setData };
}
