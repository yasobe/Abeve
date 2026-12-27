import type { CSSProperties } from 'react';
import type { BarChartProps } from './component.types';
import { partOf } from './part-of';

/** All the bars start at one line and share one scale. One color, because they measure one thing. */
export function BarChart({ title, bars }: BarChartProps) {
  return (
    <figure className="ui-chart">
      <figcaption>{title}</figcaption>
      <ul>
        {bars.map(({ label, value }) => (
          <li key={label}>
            <span>{label}</span>
            <b>{value}</b>
            <i aria-hidden style={{ '--part': partOf(value, bars) } as CSSProperties} />
          </li>
        ))}
      </ul>
    </figure>
  );
}
