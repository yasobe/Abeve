import type { MessageProps } from './component.types';

export function Message({ kind = 'notice', children }: MessageProps) {
  if (kind === 'problem') {
    return (
      <p className="ui-problem" role="alert">
        {children}
      </p>
    );
  }
  return (
    <p className="ui-note" role="note">
      {children}
    </p>
  );
}
