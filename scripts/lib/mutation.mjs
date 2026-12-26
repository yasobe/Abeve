// The settings of the mutation tests, which both packages share. Run them with: pnpm mutation
import { declareValuePlugin, PluginKind } from '@stryker-mutator/api/plugin';

/**
 * Where a change is not a changed rule, with the reason. Everything else that no test notices needs a
 * new test, or a comment with a reason next to the line: "Stryker disable next-line ...: reason".
 */
export function reasonToSkip(path) {
  if (path.isNewExpression() && path.node.callee.name === 'Error') {
    return 'The text of a plain error is for the log. A rule that people meet has its own error class.';
  }
  if (path.isCallExpression() && path.node.callee.name === 'reportProblem') {
    return 'The words of a report are for the log.';
  }
  if (
    path.isCallExpression() &&
    ['console.error', 'console.warn'].some((name) => path.get('callee').matchesPattern(name))
  ) {
    return 'The words of a line in the log.';
  }
  return undefined;
}

export const strykerPlugins = [
  declareValuePlugin(PluginKind.Ignore, 'not-a-rule', { shouldIgnore: reasonToSkip }),
];

/** @param {string[]} mutate Files with rules. Not screens, texts, connections or local substitutes. */
export const mutationConfig = (mutate) => ({
  plugins: ['@stryker-mutator/vitest-runner', import.meta.filename],
  ignorers: ['not-a-rule'],
  testRunner: 'vitest',
  // A change that makes a loop endless is noticed by the time. The tests of these files take a second.
  timeoutMS: 2000,
  mutate,
  reporters: ['clear-text', 'json'],
  clearTextReporter: { allowColor: false, logTests: false },
  jsonReporter: { fileName: 'reports/mutation.json' },
  // Everything that stays has a written reason, so nothing may survive.
  thresholds: { high: 100, low: 100, break: 100 },
});
