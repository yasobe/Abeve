/**
 * What a page of the website may load and run. Text that someone managed to put into a page as code does
 * not run, because it does not have the nonce: a random value that changes with every page.
 * Why this way, and what was measured: docs/decisions/08-content-security-policy.md.
 */
export function contentSecurityPolicy({
  nonce,
  reportsTo,
  isDevServer,
}: {
  nonce: string;
  /** The address that problems are sent to, if there is one. */
  reportsTo: string | null;
  isDevServer: boolean;
}): string {
  const rules = {
    'default-src': ["'self'"],
    // Code that has the nonce may load the other files of the page. React needs `eval` to show errors
    // during development, and never in a finished build.
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDevServer ? ["'unsafe-eval'"] : []),
    ],
    // The components have `style` attributes, and a nonce does not cover those.
    'style-src': ["'self'", "'unsafe-inline'"],
    // The picture for the authenticator app is a data: address.
    'img-src': ["'self'", 'data:'],
    // The website itself never talks to Supabase from the browser. Only its server does.
    'connect-src': ["'self'", ...(reportsTo === null ? [] : [new URL(reportsTo).origin])],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return Object.entries(rules)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
}
