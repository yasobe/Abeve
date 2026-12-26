// Runs before every build, here and on EAS. A phone build that starts with bad values would fail only
// on the user's phone, and a secret key would already be inside the app.
import { assertDeploymentMatches } from '../../../packages/shared/src/deployment-env.ts';
import { loadConfig } from '../../../packages/shared/src/env.ts';
import { loadTelemetryConfig } from '../../../packages/shared/src/telemetry/config.ts';

try {
  const { appEnv } = loadConfig(
    {
      appEnv: process.env.EXPO_PUBLIC_APP_ENV,
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    },
    'EXPO_PUBLIC_',
  );
  loadTelemetryConfig(
    {
      sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
      posthogKey: process.env.EXPO_PUBLIC_POSTHOG_KEY,
    },
    'EXPO_PUBLIC_',
  );
  assertDeploymentMatches(process.env.VERCEL_ENV, appEnv, 'EXPO_PUBLIC_');
  console.log(`Environment: ${appEnv}`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
