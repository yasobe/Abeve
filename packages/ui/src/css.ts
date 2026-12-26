import { fontSize, palettes, type Colors } from './tokens';

/**
 * The colors for a web page. They follow the light or dark setting of the computer, without scripts.
 * `data-theme="dark"` on the page overrides it.
 */
export const themeCss = `:root{color-scheme:light dark;${Object.entries(palettes.light)
  .map(([name, value]) => `--${name}:light-dark(${value},${palettes.dark[name as keyof Colors]});`)
  .join('')}}
:root[data-theme=light]{color-scheme:light}
:root[data-theme=dark]{color-scheme:dark}`;

const names = Object.keys(palettes.light) as (keyof Colors)[];
/** Use these in web styles instead of fixed colors: `var(--text)`. */
export const cssColors = Object.fromEntries(
  names.map((name) => [name, `var(--${name})`]),
) as Colors;

/** Relative to the text size the person chose in the browser. */
export const rem = (size: number) => `${size / 16}rem`;
export const cssFontSize = {
  body: rem(fontSize.body),
  small: rem(fontSize.small),
  heading: rem(fontSize.heading),
  title: rem(fontSize.title),
};
