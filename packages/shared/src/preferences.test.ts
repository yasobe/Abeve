import { expect, it } from 'vitest';
import { matchLocales, parsePreferences } from './preferences';

const START = {
  locale: null,
  accountLocale: null,
  theme: 'system',
  look: 'precise',
  welcomeSeen: false,
};

it.each([null, '', 'not json', 'null', '[]', '"x"'])(
  'starts from the defaults with %j',
  (stored) => {
    expect(parsePreferences(stored)).toEqual(START);
  },
);

it('keeps what can be read when one value is wrong', () => {
  const stored = JSON.stringify({ locale: 'fr', theme: 'dark', welcomeSeen: true });
  expect(parsePreferences(stored)).toEqual({ ...START, theme: 'dark', welcomeSeen: true });
});

it('keeps a look that exists, and returns to the default from one that was removed', () => {
  expect(parsePreferences(JSON.stringify({ look: 'bold' })).look).toBe('bold');
  expect(parsePreferences(JSON.stringify({ look: 'old' })).look).toBe('precise');
});

it('prefers the language that was chosen on this device', () => {
  expect(matchLocales('en', 'he')).toEqual({ device: 'en', account: 'en' });
  expect(matchLocales(null, 'en')).toEqual({ device: 'en', account: 'en' });
});
