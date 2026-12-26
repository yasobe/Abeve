import type { AppConfig } from '@repo/shared';

/**
 * Without a server there is only sample data, and only on a developer's computer or in the demo, so
 * the dashboard is open there without sign-in. Everywhere else server/admin.ts lets only an admin in.
 */
export function isDashboardOpen(config: AppConfig): boolean {
  return config.supabase === null && ['development', 'demo'].includes(config.appEnv);
}
