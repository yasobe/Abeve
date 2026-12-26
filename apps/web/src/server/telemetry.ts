import 'server-only';
import { randomUUID } from 'node:crypto';
import {
  loadTelemetrySwitches,
  startTelemetry,
  type Database,
  type TelemetrySwitches,
} from '@repo/shared';
import { createClient } from '@supabase/supabase-js';
import { after } from 'next/server';
import { config, telemetryConfig } from '@/env';

const SWITCHES_LIVE_MS = 60_000;
let known: { at: number; value: Promise<TelemetrySwitches> } | undefined;

/**
 * As a visitor without an account: the switches are open to everyone. Asked once a minute and not for
 * every page.
 */
export function loadSwitches(): Promise<TelemetrySwitches> {
  if (config.supabase === null) return loadTelemetrySwitches(null);
  if (known === undefined || Date.now() - known.at > SWITCHES_LIVE_MS) {
    const client = createClient<Database>(config.supabase.url, config.supabase.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    known = { at: Date.now(), value: loadTelemetrySwitches(client) };
  }
  return known.value;
}

export function startServerTelemetry(): void {
  startTelemetry({
    appEnv: config.appEnv,
    area: 'server',
    config: telemetryConfig,
    loadSwitches,
    newId: randomUUID,
    keepAlive: (work) => {
      try {
        after(work);
      } catch {
        // Not inside a request, for example while the server starts. Then nothing is about to stop it.
      }
    },
  });
}
