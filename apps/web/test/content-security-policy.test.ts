import { expect, it } from 'vitest';
import { contentSecurityPolicy } from '../src/content-security-policy';

const rules = (reportsTo: string | null = null, isDevServer = false): Record<string, string> =>
  Object.fromEntries(
    contentSecurityPolicy({ nonce: 'abc', reportsTo, isDevServer })
      .split('; ')
      .map((rule) => {
        const [name = '', ...values] = rule.split(' ');
        return [name, values.join(' ')];
      }),
  );

it('runs only code that has the nonce', () => {
  expect(rules()).toEqual({
    'default-src': "'self'",
    'script-src': "'self' 'nonce-abc' 'strict-dynamic'",
    'style-src': "'self' 'unsafe-inline'",
    'img-src': "'self' data:",
    'connect-src': "'self'",
    'object-src': "'none'",
    'base-uri': "'none'",
    'form-action': "'self'",
    'frame-ancestors': "'none'",
  });
});

it('lets problems be reported, only to the server that was set', () => {
  expect(rules('https://o1.ingest.de.sentry.io/api/456/envelope/')['connect-src']).toBe(
    "'self' https://o1.ingest.de.sentry.io",
  );
});

it('allows eval only on the development server', () => {
  expect(rules(null, true)['script-src']).toContain("'unsafe-eval'");
});
