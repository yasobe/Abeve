import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from './database.types';

const ALL_OFF = { sign_in_google: false, sign_in_apple: false };
export type PublicFlags = typeof ALL_OFF;

export interface FeatureFlags {
  /** Never fails: without a clear "on" from the server, a capability stays off. */
  load(): Promise<PublicFlags>;
}

const rowsSchema = z.array(z.object({ key: z.string(), enabled: z.boolean() }));

/** `null` means no server is configured, and then everything is off. */
export function createFeatureFlags(client: SupabaseClient<Database> | null): FeatureFlags {
  return {
    load: async () => {
      if (client === null) return ALL_OFF;
      try {
        const { data, error } = await client
          .from('feature_flags')
          .select('key, enabled')
          .in('key', Object.keys(ALL_OFF))
          .retry(false);
        if (error) throw new Error('Could not load the switches', { cause: error });
        const on = new Set(
          rowsSchema
            .parse(data)
            .filter(({ enabled }) => enabled)
            .map(({ key }) => key),
        );
        return {
          sign_in_google: on.has('sign_in_google'),
          sign_in_apple: on.has('sign_in_apple'),
        };
      } catch (error) {
        console.error('Switches are off, because they could not be read', error);
        return ALL_OFF;
      }
    },
  };
}
