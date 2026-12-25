import type { AppConfig } from '@repo/shared';

/**
 * There is no sign-in yet, so the dashboard exists only on a developer's computer.
 * Replace this check with a real session check when sign-in is built.
 */
export function isDashboardOpen(config: AppConfig): boolean {
  return config.appEnv === 'development';
}
