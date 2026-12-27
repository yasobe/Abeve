import type { BarChartProps } from './component.types';

/** How long a bar is, next to the longest one. */
export function partOf(value: number, bars: BarChartProps['bars']): `${number}%` {
  const longest = Math.max(...bars.map((bar) => bar.value));
  return longest <= 0 ? '0%' : `${(Math.max(value, 0) / longest) * 100}%`;
}
