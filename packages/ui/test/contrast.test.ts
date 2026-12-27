import { describe, expect, it } from 'vitest';
import { looks, themeCss, type Colors, type Look } from '../src';

/** The formula of WCAG 2.2, https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio */
function luminance(hex: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
function contrast(one: string, two: string) {
  const [low = 0, high = 0] = [luminance(one), luminance(two)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

const TEXT: [keyof Colors, keyof Colors][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['accent', 'background'],
  ['accent', 'surface'],
  ['danger', 'background'],
  ['danger', 'surface'],
  ['noticeText', 'noticeBackground'],
  ['onAccent', 'accent'],
  ['onDanger', 'danger'],
  ['text', 'content'],
  ['textMuted', 'content'],
  ['accent', 'content'],
  ['danger', 'content'],
  ['onHighlight', 'highlight'],
];
const CONTROLS: [keyof Colors, keyof Colors][] = [
  ['controlBorder', 'background'],
  ['controlBorder', 'surface'],
  ['accent', 'background'],
  ['danger', 'background'],
  ['controlBorder', 'content'],
  ['accent', 'content'],
  ['danger', 'content'],
];

const THEMES = (Object.keys(looks) as Look[]).flatMap((look) =>
  (['light', 'dark'] as const).map((scheme) => [look, scheme] as const),
);

it('measures like the standard', () => {
  expect(contrast('#ffffff', '#000000')).toBeCloseTo(21);
  expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
});

describe.each(THEMES)('%s, %s', (look, scheme) => {
  const colors = looks[look].colors[scheme];

  it.each(TEXT)('%s can be read on %s', (text, behind) => {
    expect(contrast(colors[text], colors[behind])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(CONTROLS)('%s can be seen on %s', (edge, behind) => {
    expect(contrast(colors[edge], colors[behind])).toBeGreaterThanOrEqual(3);
  });

  it('reaches the web page', () => {
    const [, css = ''] = themeCss.split(`[data-look=${look}]`);
    for (const color of Object.values(colors)) expect(css.split('\n')[0]).toContain(color);
  });
});
