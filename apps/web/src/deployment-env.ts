/**
 * Vercel builds previews and production from the same code, with different variables.
 * A mix-up would connect a preview to real user data, or open the dashboard to everyone, so the
 * build stops instead.
 */
export function assertDeploymentMatches(
  vercelEnv: string | undefined,
  appEnv: string | undefined,
): void {
  // Anything else is a personal computer: no Vercel, or `vercel dev`.
  if (vercelEnv !== 'production' && vercelEnv !== 'preview') return;
  if (appEnv !== (vercelEnv === 'production' ? 'production' : 'staging')) {
    throw new Error(
      `NEXT_PUBLIC_APP_ENV is "${appEnv ?? ''}" but this is a Vercel ${vercelEnv} deployment. ` +
        'Use production only for Production, and staging for Preview.',
    );
  }
}
