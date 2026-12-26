import 'server-only';
import { AuthProblemError, reportProblem, type PlainMessageKey } from '@repo/shared';

/** The name of a text. The browser translates it, so it follows the language of the page. */
export function explain(error: unknown): PlainMessageKey {
  const problem = error instanceof AuthProblemError ? error.problem : 'unknown';
  if (problem === 'unknown') reportProblem('An action failed', error);
  return `problem.${problem}`;
}
