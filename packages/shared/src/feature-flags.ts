import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from './database.types';
import type { TelemetrySwitches } from './telemetry';

const PUBLIC_FLAGS = ['sign_in_google', 'sign_in_apple'] as const;
export type PublicFlags = Record<(typeof PUBLIC_FLAGS)[number], boolean>;

export interface FeatureFlags {
  /** Never fails: without a clear "on" from the server, a capability stays off. */
  load(): Promise<PublicFlags>;
}

const rowsSchema = z.array(z.object({ key: z.string(), enabled: z.boolean() }));

/** The switches that are on. An empty list also when there is no server, or no clear answer. */
async function readOn(
  client: SupabaseClient<Database> | null,
  keys: readonly string[],
): Promise<ReadonlySet<string>> {
  if (client === null) return new Set();
  try {
    const { data, error } = await client
      .from('feature_flags')
      .select('key, enabled')
      .in('key', keys)
      .retry(false);
    if (error) throw new Error('Could not load the switches', { cause: error });
    return new Set(
      rowsSchema
        .parse(data)
        .filter(({ enabled }) => enabled)
        .map(({ key }) => key),
    );
  } catch (error) {
    // Not through reportProblem, which has to read the switches itself.
    console.error('Switches are off, because they could not be read', error);
    return new Set();
  }
}

/** `null` means no server is configured, and then everything is off. */
export function createFeatureFlags(client: SupabaseClient<Database> | null): FeatureFlags {
  return {
    load: async () => {
      const on = await readOn(client, PUBLIC_FLAGS);
      return {
        sign_in_google: on.has('sign_in_google'),
        sign_in_apple: on.has('sign_in_apple'),
      };
    },
  };
}

/** Whether reports may leave to Sentry and PostHog. */
export async function loadTelemetrySwitches(
  client: SupabaseClient<Database> | null,
): Promise<TelemetrySwitches> {
  const on = await readOn(client, ['send_problems_to_sentry', 'send_usage_to_posthog']);
  return { problems: on.has('send_problems_to_sentry'), usage: on.has('send_usage_to_posthog') };
}
