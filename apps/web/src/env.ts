import { loadConfig } from '@repo/shared';

// Next.js inlines NEXT_PUBLIC_ variables only when they are read by their full name.
export const config = loadConfig(
  {
    appEnv: process.env.NEXT_PUBLIC_APP_ENV,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
  'NEXT_PUBLIC_',
);
