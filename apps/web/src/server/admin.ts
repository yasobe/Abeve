import 'server-only';
import {
  createItemRepository,
  createMemoryAdminRepository,
  createSupabaseAdminRepository,
  reportProblem,
  type AdminRepository,
  type ItemRepository,
  type PlainMessageKey,
} from '@repo/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { isDashboardOpen } from '@/dashboard-access';
import { config } from '@/env';
import { getTranslate } from './locale';
import { getSessionClient, hasSession } from './session';

export interface Admin {
  items: ItemRepository;
  admin: AdminRepository;
}

/** LOCAL SUBSTITUTE: one copy, so a change stays until the development server stops. */
let sample: AdminRepository | undefined;

/** The data of the dashboard, or `null` if this person may not see it. Asked once for each request. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  if (isDashboardOpen(config)) {
    sample ??= createMemoryAdminRepository();
    return { items: createItemRepository(null), admin: sample };
  }
  const client = await getSessionClient();
  if (client === null || !(await hasSession(client))) return null;
  // The database checks the token, the role, the open session and the second step.
  const { data: isAdmin, error } = await client.rpc('is_admin');
  if (error) reportProblem('Could not check the role, so the dashboard stays closed', error);
  return isAdmin === true
    ? { items: createItemRepository(client), admin: createSupabaseAdminRepository(client) }
    : null;
});

/**
 * The first line of every page and every action of the dashboard. To everyone who is not an admin
 * they do not exist. The database checks again, whatever is written here.
 */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (admin === null) notFound();
  return admin;
}

/** The title would also tell everyone else that the page exists. */
export async function adminTitle(
  title: PlainMessageKey | { text: string | undefined },
): Promise<Metadata> {
  if ((await getAdmin()) === null) return {};
  if (typeof title === 'string') return { title: (await getTranslate())(title) };
  return title.text === undefined ? {} : { title: title.text };
}
