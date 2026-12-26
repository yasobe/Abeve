/** Where reports go. Both values are public: they only let someone send, and never read. */
export interface TelemetryConfig {
  sentry: { url: string; key: string } | null;
  posthogKey: string | null;
}

export interface RawTelemetryEnv {
  sentryDsn: string | undefined;
  posthogKey: string | undefined;
}

/** `https://<key>@<host>.sentry.io/<project>`, https://docs.sentry.io/concepts/key-terms/dsn-explainer/ */
const DSN = /^https:\/\/([\da-z]+)@((?:[\da-z-]+\.)+sentry\.io)\/(\d+)$/;

/** Empty values mean that the service is not connected. A wrong one stops the start, without printing it. */
export function loadTelemetryConfig(raw: RawTelemetryEnv, prefix: string): TelemetryConfig {
  const problems: string[] = [];
  const dsn = raw.sentryDsn?.trim() ?? '';
  const posthogKey = raw.posthogKey?.trim() ?? '';

  const [, key, host, project] = DSN.exec(dsn) ?? [];
  const isDsn = key !== undefined && host !== undefined && project !== undefined;
  if (dsn !== '' && !isDsn) {
    problems.push(`${prefix}SENTRY_DSN must look like https://key@name.ingest.de.sentry.io/123`);
  }
  // phx_ is a personal key, which can read everything.
  if (posthogKey !== '' && !/^phc_\w+$/.test(posthogKey)) {
    problems.push(`${prefix}POSTHOG_KEY must start with phc_ (never use a personal key here)`);
  }
  if (problems.length > 0) {
    throw new Error(`Invalid environment variables:\n- ${problems.join('\n- ')}`);
  }
  return {
    sentry: isDsn ? { url: `https://${host}/api/${project}/envelope/`, key } : null,
    posthogKey: posthogKey === '' ? null : posthogKey,
  };
}
