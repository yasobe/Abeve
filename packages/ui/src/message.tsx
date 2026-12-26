import type { MessageProps } from './component.types';
import { cssColors } from './css';
import { radius, spacing } from './tokens';

export function Message({ kind = 'notice', children }: MessageProps) {
  if (kind === 'problem') {
    return (
      <p role="alert" style={{ color: cssColors.danger }}>
        {children}
      </p>
    );
  }
  return (
    <p
      role="note"
      style={{
        background: cssColors.noticeBackground,
        borderRadius: radius,
        color: cssColors.noticeText,
        padding: spacing.medium,
      }}
    >
      {children}
    </p>
  );
}
