import type { AppEnv } from '../env';
import type { TelemetryConfig } from './config';
import { describeProblem, scrubText, type ProblemPart } from './scrub';
import { usageEventSchema, type UsageEvent } from './usage';

/** Sentry and PostHog are used through this file only. Replacing one of them changes nothing else. */

export interface TelemetrySwitches {
  problems: boolean;
  usage: boolean;
}

export interface TelemetryOptions {
  appEnv: AppEnv;
  /** Which part of the system reports. */
  area: 'app' | 'website' | 'server';
  config: TelemetryConfig;
  /** Must not fail. Without a clear "on", nothing is sent. */
  loadSwitches: () => Promise<TelemetrySwitches>;
  /** A random UUID. */
  newId: () => string;
  /**
   * The random number of this device, which says that two events came from the same one. It exists only
   * while the person agrees. Left out where usage is not measured.
   */
  deviceId?: { get: () => Promise<string>; forget: () => Promise<void> };
  /** A server may stop right after the answer. This keeps it until the report was sent. */
  keepAlive?: (work: Promise<void>) => void;
  send?: typeof fetch;
}

const SWITCHES_LIVE_MS = 60_000;
const HOUR_MS = 60 * 60_000;
/** An error in a loop must not use up what the service gives for a month. */
const MAX_PROBLEMS_PER_HOUR = 30;
const TIMEOUT_MS = 5000;
/** Chosen in docs/decisions/05-monitoring.md: the European Union. */
const POSTHOG_URL = 'https://eu.i.posthog.com/i/v0/e/';

export interface Telemetry {
  reportProblem: (what: string, error: unknown) => void;
  trackUsage: (event: UsageEvent) => void;
  /** `false` also forgets the number of this device. */
  setUsageConsent: (isAgreed: boolean) => void;
}

export function createTelemetry(options: TelemetryOptions): Telemetry {
  const { appEnv, area, config, loadSwitches, newId, deviceId, keepAlive } = options;
  let isAgreed = false;
  let switches: { at: number; value: Promise<TelemetrySwitches> } | null = null;
  let recent = { since: 0, seen: new Set<string>() };

  const readSwitches = () => {
    if (switches === null || Date.now() - switches.at > SWITCHES_LIVE_MS) {
      switches = { at: Date.now(), value: loadSwitches() };
    }
    return switches.value;
  };

  /** The same problem is sent once an hour. */
  const isNews = (parts: ProblemPart[], what: string) => {
    if (Date.now() - recent.since > HOUR_MS) recent = { since: Date.now(), seen: new Set() };
    const print = `${what} ${parts.map(({ type, message }) => `${type} ${message}`).join(' ')}`;
    if (recent.seen.has(print) || recent.seen.size >= MAX_PROBLEMS_PER_HOUR) return false;
    recent.seen.add(print);
    return true;
  };

  const post = async (url: string, body: string, type: string) => {
    const stop = new AbortController();
    const timer = setTimeout(() => {
      stop.abort();
    }, TIMEOUT_MS);
    try {
      const answer = await (options.send ?? fetch)(url, {
        method: 'POST',
        headers: { 'content-type': type },
        body,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: stop.signal,
      });
      if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
    } finally {
      clearTimeout(timer);
    }
  };

  const run = (work: () => Promise<void>) => {
    const done = work().catch((error: unknown) => {
      // Never reported: a report about a failed report would not end.
      console.warn('A report was not sent', error);
    });
    keepAlive?.(done);
  };

  return {
    reportProblem: (what, error) => {
      run(async () => {
        const parts = describeProblem(error);
        const report = problemReport({ what: scrubText(what), parts, appEnv, area, id: newId() });
        if (!isNews(parts, report.transaction)) return;
        const { sentry } = config;
        if (sentry !== null && (await readSwitches()).problems) {
          const query = `sentry_version=7&sentry_key=${sentry.key}&sentry_client=foundation%2F1.0`;
          // Plain text, so a browser does not ask for permission first.
          await post(`${sentry.url}?${query}`, envelope(report), 'text/plain;charset=UTF-8');
        } else keepLocal(appEnv, 'sentry', report);
      });
    },

    trackUsage: (event) => {
      if (!isAgreed || deviceId === undefined) return;
      run(async () => {
        const { name, ...values } = usageEventSchema.parse(event);
        const isOn = config.posthogKey !== null && (await readSwitches()).usage;
        // The person may have said no while we were waiting. Asked before the number is created too.
        const id = hasConsent() ? await deviceId.get() : null;
        if (id === null) return;
        if (!hasConsent()) {
          await deviceId.forget();
          return;
        }
        const report = {
          event: name,
          distinct_id: id,
          properties: {
            ...values,
            app_env: appEnv,
            // No profile of a person, and no place that is guessed from the network address.
            $process_person_profile: false,
            $geoip_disable: true,
          },
        };
        if (isOn) {
          const body = JSON.stringify({ api_key: config.posthogKey, ...report });
          await post(POSTHOG_URL, body, 'application/json');
        } else keepLocal(appEnv, 'posthog', report);
      });
    },

    setUsageConsent: (next) => {
      isAgreed = next;
      if (!next && deviceId !== undefined) run(() => deviceId.forget());
    },
  };

  /** A function, because the answer can change while we wait. */
  function hasConsent() {
    return isAgreed;
  }
}

/** LOCAL SUBSTITUTE for both services: shows what would be sent. Outside development it does nothing. */
function keepLocal(appEnv: AppEnv, service: string, report: unknown): void {
  if (appEnv !== 'development') return;
  console.info(`LOCAL SUBSTITUTE for ${service}, nothing was sent: ${JSON.stringify(report)}`);
}

interface ProblemInput {
  what: string;
  parts: ProblemPart[];
  appEnv: AppEnv;
  area: string;
  id: string;
}

function problemReport({ what, parts, appEnv, area, id }: ProblemInput) {
  return {
    event_id: id.replaceAll('-', ''),
    timestamp: new Date().toISOString(),
    platform: 'javascript',
    level: 'error',
    environment: appEnv,
    // No user, and Sentry must not take the network address of the sender.
    sdk: { name: 'foundation', version: '1.0', settings: { infer_ip: 'never' } },
    transaction: what,
    tags: { area },
    fingerprint: [area, what, parts[0]?.type ?? '', parts[0]?.message ?? ''],
    // Sentry expects the cause first.
    exception: { values: parts.map(({ type, message }) => ({ type, value: message })).reverse() },
    extra: { stack: parts.map(({ stack }) => stack ?? '').join('\n\n') },
  };
}

/** https://develop.sentry.dev/sdk/foundations/envelopes/ */
function envelope(report: { event_id: string }): string {
  const headers = { event_id: report.event_id, sent_at: new Date().toISOString() };
  return [headers, { type: 'event' }, report].map((part) => JSON.stringify(part)).join('\n');
}

// One for each running program, because a problem can happen before any screen exists -------------------

let current: Telemetry | null = null;

/** Called once when an app or a server starts. */
export function startTelemetry(options: TelemetryOptions): void {
  current = createTelemetry(options);
}

/**
 * Every problem that a person could notice goes through here. `what` is a fixed English sentence.
 * The original stays on this device or server, and only a cleaned copy is ever sent.
 */
export function reportProblem(what: string, error: unknown): void {
  console.error(what, error);
  current?.reportProblem(what, error);
}

export function trackUsage(event: UsageEvent): void {
  current?.trackUsage(event);
}

export function setUsageConsent(isAgreed: boolean): void {
  current?.setUsageConsent(isAgreed);
}
