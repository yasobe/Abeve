import { Button } from './button';
import type { EmptyStateProps, ErrorStateProps, LoadingProps } from './component.types';
import { Message } from './message';

/** The three things a screen shows when it has no content: loading, error and empty. */

export function Loading({ label }: LoadingProps) {
  return (
    <p className="ui-muted" role="status">
      {label}
    </p>
  );
}

export function ErrorState({ text, retryLabel, onRetry }: ErrorStateProps) {
  return (
    <div className="ui-state">
      <Message kind="problem">{text}</Message>
      <Button label={retryLabel} onPress={onRetry} />
    </div>
  );
}

export function EmptyState({ text, children }: EmptyStateProps) {
  return (
    <div className="ui-state">
      <p className="ui-muted">{text}</p>
      {children}
    </div>
  );
}
