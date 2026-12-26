import 'server-only';
import { createItemRepository, type ItemRepository } from '@repo/shared';
import { isDashboardOpen } from '@/dashboard-access';
import { config } from '@/env';
import { getSessionClient, hasSession } from './session';

/** The data of the dashboard, or `null` if this person may not see it. */
export async function getDashboardItems(): Promise<ItemRepository | null> {
  if (isDashboardOpen(config)) return createItemRepository(null);
  const client = await getSessionClient();
  if (client === null || !(await hasSession(client))) return null;
  // The database checks the token, the role, the open session and the second step.
  const { data: isAdmin, error } = await client.rpc('is_admin');
  if (error) console.error('Could not check the role, so the dashboard stays closed', error);
  return isAdmin === true ? createItemRepository(client) : null;
}
