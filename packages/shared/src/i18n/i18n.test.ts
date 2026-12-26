import { describe, expect, it } from 'vitest';
import { createTranslate, directionOf, formatDate, LOCALES, messages } from './index';

const valuesIn = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

describe.each(LOCALES)('texts in %s', (locale) => {
  it('has every text of every other language, and nothing extra', () => {
    for (const other of LOCALES) {
      expect(Object.keys(messages[locale]).sort()).toEqual(Object.keys(messages[other]).sort());
    }
  });

  it.each(Object.entries(messages[locale]))(
    '%s is written, and uses the same values',
    (key, text) => {
      expect(text.trim()).not.toBe('');
      expect(text).toBe(text.trim());
      expect(valuesIn(text)).toEqual(valuesIn(messages.he[key as keyof typeof messages.he]));
    },
  );
});

it('has no Hebrew left in the English texts', () => {
  const left = Object.entries(messages.en).filter(([, text]) => /\p{Script=Hebrew}/u.test(text));
  expect(left).toEqual([]);
});

it('has no text that was copied to Hebrew without a translation', () => {
  // Item is the placeholder name of the entity, and stays in English.
  const names = new Set(['nav.items', 'items.title']);
  const left = Object.entries(messages.he).filter(
    ([key, text]) => !names.has(key) && !/\p{Script=Hebrew}/u.test(text),
  );
  expect(left).toEqual([]);
});

it('puts values in, apart from the direction of the sentence', () => {
  const t = createTranslate('he');
  expect(t('signIn.localCode', { code: '123' })).toContain('\u2068123\u2069');
  expect(t('welcome.step', { current: 1, total: 3 })).toMatch(/1.*3/);
  // A value is never read as a pattern.
  expect(t('signIn.localCode', { code: '{code} $&' })).toContain('\u2068{code} $&\u2069');
});

it('knows the direction and the date format of each language', () => {
  expect(LOCALES.map(directionOf)).toEqual(['rtl', 'ltr']);
  expect(formatDate('en', '2026-01-02T23:30:00.000Z')).toBe('2 Jan 2026');
  expect(formatDate('he', '2026-01-02T23:30:00.000Z')).toContain('2026');
});
