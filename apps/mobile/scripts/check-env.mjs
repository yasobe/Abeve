// Runs before every build, here and on EAS. A phone build that starts with bad values would fail only
// on the user's phone, and a secret key would already be inside the app.
import { loadConfig } from '../../../packages/shared/src/env.ts';

try {
  const { appEnv } = loadConfig(
    {
      appEnv: process.env.EXPO_PUBLIC_APP_ENV,
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    },
    'EXPO_PUBLIC_',
  );
  console.log(`Environment: ${appEnv}`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
