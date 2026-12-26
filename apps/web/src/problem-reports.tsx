'use client';

import { reportProblem, startTelemetry, type TelemetrySwitches } from '@repo/shared';
import { useEffect } from 'react';
import { config, telemetryConfig } from '@/env';

/** Problems in the browser of a visitor. The server already asked whether reports may leave. */
export function ProblemReports({ switches }: { switches: TelemetrySwitches }) {
  const { problems, usage } = switches;
  useEffect(() => {
    startTelemetry({
      appEnv: config.appEnv,
      area: 'website',
      config: telemetryConfig,
      loadSwitches: () => Promise.resolve({ problems, usage }),
      newId: () => crypto.randomUUID(),
    });
    const onError = ({ error }: ErrorEvent) => {
      reportProblem('Something on the website failed, and nobody handled it', error);
    };
    const onRejection = ({ reason }: PromiseRejectionEvent) => {
      reportProblem('Something on the website failed, and nobody handled it', reason);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [problems, usage]);
  return null;
}
