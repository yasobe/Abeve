import type { ItemCardProps } from './item-card.types';
import { colors, fontSize, radius, spacing } from './tokens';

export function ItemCard({ title, subtitle }: ItemCardProps) {
  return (
    <article
      style={{
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: radius,
        padding: spacing.medium,
      }}
    >
      <strong style={{ color: colors.text, fontSize: fontSize.body }}>{title}</strong>
      <div style={{ color: colors.textMuted, fontSize: fontSize.small }}>{subtitle}</div>
    </article>
  );
}
