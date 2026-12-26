import { loadConfig, loadTelemetryConfig } from '@repo/shared';

// Next.js inlines NEXT_PUBLIC_ variables only when they are read by their full name.
export const config = loadConfig(
  {
    appEnv: process.env.NEXT_PUBLIC_APP_ENV,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
  'NEXT_PUBLIC_',
);

/** The website reports problems. It does not measure visitors: only the app does, after consent. */
export const telemetryConfig = loadTelemetryConfig(
  { sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN, posthogKey: undefined },
  'NEXT_PUBLIC_',
);
