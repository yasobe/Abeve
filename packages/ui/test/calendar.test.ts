import { expect, it } from 'vitest';
import { addMonths, monthOf, todayText, weeksOf } from '../src/calendar';

it('a day belongs to its month, whatever the time zone', () => {
  expect(monthOf('2026-12-31')).toEqual({ year: 2026, month: 12 });
});

it.each([
  [{ year: 2026, month: 12 }, 1, { year: 2027, month: 1 }],
  [{ year: 2027, month: 1 }, -1, { year: 2026, month: 12 }],
  [{ year: 2026, month: 5 }, -24, { year: 2024, month: 5 }],
])('the month after or before %j', (month, count, expected) => {
  expect(addMonths(month, count)).toEqual(expected);
});

it('every day of a month is there once, under its weekday', () => {
  // 1 December 2026 is a Tuesday.
  const december = weeksOf({ year: 2026, month: 12 });
  expect(december[0]).toEqual([
    null,
    null,
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
  ]);
  expect(december.flat().filter((day) => day !== null)).toHaveLength(31);
  expect(december.every((week) => week.length === 7)).toBe(true);
});

it('February has 29 days only in a leap year', () => {
  const lengthOf = (year: number) =>
    weeksOf({ year, month: 2 })
      .flat()
      .filter((day) => day !== null).length;
  expect([2024, 2026, 2100].map(lengthOf)).toEqual([29, 28, 28]);
});

it('today is the day where the person is', () => {
  expect(todayText(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
});
