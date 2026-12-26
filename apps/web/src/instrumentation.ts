import type { Instrumentation } from 'next';

/** Runs once when the server starts, so a bad environment stops it before the first request. */
export async function register() {
  await import('./env');
  if (process.env['NEXT_RUNTIME'] === 'nodejs') {
    (await import('./server/telemetry')).startServerTelemetry();
  }
}

/** Every error that a page, an action or an address of the server did not handle. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  const { reportProblem } = await import('@repo/shared');
  // The pattern of the address, such as /users/[id], and never the address itself.
  reportProblem(`The server failed at ${context.routePath}`, error);
};
