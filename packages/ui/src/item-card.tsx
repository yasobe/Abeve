import type { ItemCardProps } from './item-card.types';

export function ItemCard({ title, subtitle }: ItemCardProps) {
  return (
    <article className="ui-item">
      <strong>{title}</strong>
      <span>{subtitle}</span>
    </article>
  );
}
