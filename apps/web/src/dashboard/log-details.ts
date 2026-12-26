import { BLOCK_REASONS, RELEASE_REASONS, type LogEntry, type Translate } from '@repo/shared';

const REASONS = [...BLOCK_REASONS, ...RELEASE_REASONS];

/** What is known about one line of the log, in words. What this version does not know is left out. */
export function describeDetails(t: Translate, { details }: LogEntry): string[] {
  const { reason, enabled, role, kind, from, to } = details;
  const parts: string[] = [];
  const known = REASONS.find((one) => one === reason);
  if (known !== undefined) parts.push(t(`reason.${known}`));
  if (typeof enabled === 'boolean') parts.push(t(enabled ? 'dashboard.on' : 'dashboard.off'));
  for (const name of [role, kind]) if (typeof name === 'string') parts.push(name);
  if (from !== undefined && to !== undefined) {
    parts.push(t('log.changed', { from: JSON.stringify(from), to: JSON.stringify(to) }));
  }
  return parts;
}
