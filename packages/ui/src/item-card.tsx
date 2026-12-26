import { cssColors, cssFontSize } from './css';
import type { ItemCardProps } from './item-card.types';
import { radius, spacing } from './tokens';

export function ItemCard({ title, subtitle }: ItemCardProps) {
  return (
    <article
      style={{
        background: cssColors.surface,
        border: `1px solid ${cssColors.border}`,
        borderRadius: radius,
        overflowWrap: 'anywhere',
        padding: spacing.medium,
      }}
    >
      <strong style={{ color: cssColors.text, fontSize: cssFontSize.body }}>{title}</strong>
      <div style={{ color: cssColors.textMuted, fontSize: cssFontSize.small }}>{subtitle}</div>
    </article>
  );
}
