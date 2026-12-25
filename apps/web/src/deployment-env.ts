/**
 * Vercel builds previews and production from the same code, with different variables.
 * A mix-up would connect a preview to real user data, so the build stops instead.
 */
export function assertDeploymentMatches(
  vercelEnv: string | undefined,
  appEnv: string | undefined,
): void {
  if (vercelEnv === undefined || vercelEnv === '') return; // Not on Vercel.
  const isProductionDeployment = vercelEnv === 'production';
  const isProductionApp = appEnv === 'production';
  if (isProductionDeployment !== isProductionApp) {
    throw new Error(
      `NEXT_PUBLIC_APP_ENV is "${appEnv ?? ''}" but this is a Vercel ${vercelEnv} deployment. ` +
        'Use production only for Production, and staging for Preview.',
    );
  }
}
