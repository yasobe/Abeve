/** Days as text, like 2026-12-31, so no time zone can move them. */

export interface Month {
  year: number;
  /** 1 to 12. */
  month: number;
}

const two = (value: number) => String(value).padStart(2, '0');
const dayText = ({ year, month }: Month, day: number) =>
  `${String(year).padStart(4, '0')}-${two(month)}-${two(day)}`;

export function monthOf(day: string): Month {
  const [year = 0, month = 1] = day.split('-').map(Number);
  return { year, month };
}

export function addMonths({ year, month }: Month, count: number): Month {
  const months = year * 12 + (month - 1) + count;
  return { year: Math.floor(months / 12), month: (((months % 12) + 12) % 12) + 1 };
}

/** The weeks of a month, from Sunday. `null` is a place before the first day or after the last. */
export function weeksOf(month: Month): (string | null)[][] {
  const start = new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  const places = Math.ceil((start + length) / 7);
  return Array.from({ length: places }, (_, week) =>
    Array.from({ length: 7 }, (__, weekday) => {
      const day = week * 7 + weekday - start + 1;
      return day >= 1 && day <= length ? dayText(month, day) : null;
    }),
  );
}

/** The day of the person who looks at the phone now. */
export function todayText(now: Date): string {
  return dayText({ year: now.getFullYear(), month: now.getMonth() + 1 }, now.getDate());
}
