import { loadConfig, loadTelemetryConfig } from '@repo/shared';

// Expo inlines EXPO_PUBLIC_ variables only when they are read by their full name.
export const config = loadConfig(
  {
    appEnv: process.env.EXPO_PUBLIC_APP_ENV,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
  'EXPO_PUBLIC_',
);

export const telemetryConfig = loadTelemetryConfig(
  {
    sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    posthogKey: process.env.EXPO_PUBLIC_POSTHOG_KEY,
  },
  'EXPO_PUBLIC_',
);
