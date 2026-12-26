export { loadTelemetryConfig, type RawTelemetryEnv, type TelemetryConfig } from './config';
export { scrubText } from './scrub';
export {
  createTelemetry,
  reportProblem,
  setUsageConsent,
  startTelemetry,
  trackUsage,
  type Telemetry,
  type TelemetryOptions,
  type TelemetrySwitches,
} from './telemetry';
export { type UsageEvent } from './usage';
