import { expect, it } from 'vitest';
import { assertDeploymentMatches } from './deployment-env';

it.each([
  [undefined, 'development'],
  ['development', 'development'],
  ['preview', 'staging'],
  ['preview', 'demo'],
  ['production', 'production'],
])('builds Vercel %s with %s', (vercelEnv, appEnv) => {
  expect(() => {
    assertDeploymentMatches(vercelEnv, appEnv, 'TEST_');
  }).not.toThrow();
});

it.each([
  ['preview', 'production'],
  ['preview', 'development'],
  ['production', 'staging'],
  ['production', 'demo'],
  ['production', undefined],
])('refuses to build Vercel %s with %s', (vercelEnv, appEnv) => {
  expect(() => {
    assertDeploymentMatches(vercelEnv, appEnv, 'TEST_');
  }).toThrow('TEST_APP_ENV');
});
