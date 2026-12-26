import { expect, it } from 'vitest';
import { assertDeploymentMatches } from '../src/deployment-env';

it.each([
  [undefined, 'development'],
  ['development', 'development'],
  ['preview', 'staging'],
  ['production', 'production'],
])('builds Vercel %s with %s', (vercelEnv, appEnv) => {
  expect(() => {
    assertDeploymentMatches(vercelEnv, appEnv);
  }).not.toThrow();
});

it.each([
  ['preview', 'production'],
  ['preview', 'development'],
  ['production', 'staging'],
  ['production', undefined],
])('refuses to build Vercel %s with %s', (vercelEnv, appEnv) => {
  expect(() => {
    assertDeploymentMatches(vercelEnv, appEnv);
  }).toThrow('NEXT_PUBLIC_APP_ENV');
});
