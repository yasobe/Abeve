import { expect, it } from 'vitest';
import { readKeptData } from './kept-data';

const USER = '00000000-0000-4000-9000-000000000001';
const KEPT = {
  userId: USER,
  items: {
    items: [
      {
        id: '33333333-3333-4333-8333-333333333333',
        title: 'a',
        createdAt: '2026-01-01T09:00:00.000Z',
      },
    ],
    hasMore: true,
  },
  settings: { locale: 'he', pushEnabled: true, emailEnabled: false, usageConsent: false },
};

it('returns what was kept, also when only a part of it is there', () => {
  expect(readKeptData(JSON.stringify(KEPT), USER)).toEqual(KEPT);
  expect(readKeptData(JSON.stringify({ userId: USER }), USER)).toEqual({ userId: USER });
});

it('returns nothing to another person', () => {
  expect(readKeptData(JSON.stringify(KEPT), '00000000-0000-4000-9000-000000000002')).toBeNull();
  expect(readKeptData(JSON.stringify({ ...KEPT, userId: '' }), '')).toBeNull();
});

it.each([
  ['', 'nothing'],
  ['{', 'text that was cut'],
  ['null', 'no object'],
  [JSON.stringify({ ...KEPT, items: { items: [{ id: 'x' }], hasMore: true } }), 'a broken item'],
  [JSON.stringify({ ...KEPT, items: { items: [] } }), 'a page without an end'],
  [JSON.stringify({ ...KEPT, settings: { locale: 'he' } }), 'settings of an older version'],
])('returns nothing for %j: %s', (text) => {
  expect(readKeptData(text, USER)).toBeNull();
});
