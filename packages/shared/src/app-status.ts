import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { isStoreUrl, isVersion } from './app-settings';
import type { Database } from './database.types';

/** What the server asks of an app that is already on a phone. */
export interface AppStatus {
  isUnderMaintenance: boolean;
  /** The oldest version that still works, like 1.2.0. */
  minimumVersion: string;
  /** Empty until the app is in the store. */
  storeUrls: { ios: string; android: string };
}

export type AppGate = 'open' | 'maintenance' | 'update';

/** Without a clear answer everything works. A mistake here must never close the app for everyone. */
export const OPEN: AppStatus = {
  isUnderMaintenance: false,
  minimumVersion: '0.0.0',
  storeUrls: { ios: '', android: '' },
};

export function isOlder(version: string, minimum: string): boolean {
  if (!isVersion(version) || !isVersion(minimum)) return false;
  const wanted = minimum.split('.').map(Number);
  const parts = version.split('.').map(Number);
  // The first part that is different decides: 1.10.0 is newer than 1.9.0.
  const different = parts.findIndex((part, i) => part !== wanted[i]);
  // Nothing is different in the same version, and then this compares 0 with 0.
  return (parts[different] ?? 0) < (wanted[different] ?? 0);
}

/** Maintenance first: there is no point in updating while nothing works. */
export function gateFor(status: AppStatus, version: string): AppGate {
  if (status.isUnderMaintenance) return 'maintenance';
  return isOlder(version, status.minimumVersion) ? 'update' : 'open';
}

const settingsSchema = z.array(z.object({ key: z.string(), value: z.unknown() }));
const switchSchema = z.array(z.object({ enabled: z.boolean() }));

/** Fails when there is no answer, so the caller keeps what it already knew. */
export async function loadAppStatus(client: SupabaseClient<Database> | null): Promise<AppStatus> {
  if (client === null) return OPEN;
  const [flags, settings] = await Promise.all([
    client.from('feature_flags').select('enabled').eq('key', 'maintenance').retry(false),
    client
      .from('app_settings')
      .select('key, value')
      .in('key', ['minimum_app_version', 'app_store_url', 'play_store_url'])
      .retry(false),
  ]);
  const error = flags.error ?? settings.error;
  if (error) throw new Error('Could not load the status of the app', { cause: error });
  const values = new Map(settingsSchema.parse(settings.data).map(({ key, value }) => [key, value]));
  const text = (key: string, fits: (value: string) => boolean, otherwise: string) => {
    const value = values.get(key);
    return typeof value === 'string' && fits(value) ? value : otherwise;
  };
  return {
    isUnderMaintenance: switchSchema.parse(flags.data).some(({ enabled }) => enabled),
    minimumVersion: text('minimum_app_version', isVersion, OPEN.minimumVersion),
    storeUrls: {
      ios: text('app_store_url', (url) => isStoreUrl('ios', url), ''),
      android: text('play_store_url', (url) => isStoreUrl('android', url), ''),
    },
  };
}
