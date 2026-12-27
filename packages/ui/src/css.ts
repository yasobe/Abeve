import { looks, type Colors, type Look, type LookTokens } from './tokens';

/** Relative to the text size the person chose in the browser. */
const rem = (size: number) => `${size / 16}rem`;

function variablesOf({
  colors,
  fonts,
  fontSize,
  titleLine,
  radius,
  line,
  rows,
}: LookTokens): string {
  const names = Object.keys(colors.light) as (keyof Colors)[];
  return [
    ...names.map((name) => [name, `light-dark(${colors.light[name]},${colors.dark[name]})`]),
    ...Object.entries(fonts).flatMap(([name, { family, weight }]) => [
      [`font-${name}`, `'${family}','${family} Fallback',system-ui,sans-serif`],
      [`weight-${name}`, weight],
    ]),
    ...Object.entries(fontSize).map(([name, size]) => [`size-${name}`, rem(size)]),
    ['title-line', titleLine],
    ['row-flow', rows === 'apart' ? 'row wrap' : 'column nowrap'],
    ['row-align', rows === 'apart' ? 'baseline' : 'start'],
    ...Object.entries(radius).map(([name, size]) => [`radius-${name}`, `${size}px`]),
    ...Object.entries(line).map(([name, size]) => [`line-${name}`, `${size}px`]),
  ]
    .map(([name, value]) => `--${name}:${value};`)
    .join('');
}

/**
 * The values of every look for a web page, where `data-look` says which one is on. The colors follow
 * the light or dark setting of the computer, without scripts. `data-theme` overrides it. Both work on
 * the whole page and on a part of it.
 */
export const themeCss = [
  ':root{color-scheme:light dark}',
  '[data-theme=light]{color-scheme:light}',
  '[data-theme=dark]{color-scheme:dark}',
  ...(Object.keys(looks) as Look[]).map(
    (look) => `[data-look=${look}]{${variablesOf(looks[look])}}`,
  ),
].join('\n');
