import type { AppConfig } from '@repo/shared';

/**
 * Without a server there is only sample data, and only on a developer's computer, so the dashboard is
 * open there without sign-in. Everywhere else server/dashboard-items.ts lets only an admin in.
 */
export function isDashboardOpen(config: AppConfig): boolean {
  return config.appEnv === 'development' && config.supabase === null;
}
