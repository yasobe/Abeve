/**
 * Vercel builds previews and production from the same code, with different variables.
 * A mix-up would connect a preview to real user data, or open the dashboard to everyone, so the
 * build stops instead. The demo has only sample data and an open dashboard: never in Production.
 */
export function assertDeploymentMatches(
  vercelEnv: string | undefined,
  appEnv: string | undefined,
  prefix: string,
): void {
  // Anything else is a personal computer: no Vercel, or `vercel dev`.
  if (vercelEnv !== 'production' && vercelEnv !== 'preview') return;
  const allowed = vercelEnv === 'production' ? ['production'] : ['staging', 'demo'];
  if (!allowed.includes(appEnv ?? '')) {
    throw new Error(
      `${prefix}APP_ENV is "${appEnv ?? ''}" but this is a Vercel ${vercelEnv} deployment. ` +
        'Use production only for Production, and staging or demo for Preview.',
    );
  }
}
