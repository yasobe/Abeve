import { Button } from './button';
import type { EmptyStateProps, ErrorStateProps, LoadingProps } from './component.types';
import { cssColors } from './css';
import { Message } from './message';
import { spacing } from './tokens';

/** The three things a screen shows when it has no content: loading, error and empty. */

export function Loading({ label }: LoadingProps) {
  return (
    <p role="status" style={{ color: cssColors.textMuted }}>
      {label}
    </p>
  );
}

export function ErrorState({ text, retryLabel, onRetry }: ErrorStateProps) {
  return (
    <div style={{ display: 'grid', gap: spacing.small, justifyItems: 'start' }}>
      <Message kind="problem">{text}</Message>
      <Button label={retryLabel} onPress={onRetry} />
    </div>
  );
}

export function EmptyState({ text, children }: EmptyStateProps) {
  return (
    <div style={{ display: 'grid', gap: spacing.medium, justifyItems: 'start' }}>
      <p style={{ color: cssColors.textMuted, margin: 0 }}>{text}</p>
      {children}
    </div>
  );
}
