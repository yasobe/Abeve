import { expect, it } from 'vitest';
import { isDashboardOpen } from '../src/dashboard-access';

it.each([
  ['development', true],
  ['demo', true],
  ['staging', false],
  ['production', false],
] as const)('dashboard without sign-in in %s: %s', (appEnv, open) => {
  expect(isDashboardOpen({ appEnv, supabase: null })).toBe(open);
});
