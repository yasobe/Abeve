import { expect, it } from 'vitest';
import { RETURN_PATHS, safeReturnPath } from './return-path';

it.each(RETURN_PATHS)('returns to %s', (path) => {
  expect(safeReturnPath(path)).toBe(path);
});

it.each([
  'https://example.com',
  '//example.com',
  '/\\example.com',
  '/settings/../..//example.com',
  'javascript:alert(1)',
  '/sign-in',
  '/welcome',
  '/nothing-here',
  '',
  undefined,
  null,
  ['/settings', '/'],
])('goes to the main screen instead of %j', (value) => {
  expect(safeReturnPath(value)).toBe('/');
});
