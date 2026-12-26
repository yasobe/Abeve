import { afterEach, expect, it, vi } from 'vitest';
import { readItemDraft, readSignInDraft, waitsForCode } from './drafts';

afterEach(() => {
  vi.useRealTimers();
});

it.each([null, '', '{', '[]', '{"title":1}', '{"id":"x","title":"a"}'])(
  'starts empty with %j',
  (stored) => {
    expect(readItemDraft(stored)).toEqual({ id: null, title: '' });
    expect(readSignInDraft(stored)).toEqual({ email: '', typedAt: 0, sent: null });
  },
);

it('returns exactly what was typed', () => {
  const item = { id: '33333333-3333-4333-8333-333333333333', title: '  חצי מש' };
  expect(readItemDraft(JSON.stringify(item))).toEqual(item);
});

it('forgets an address that was left at sign-in, for the next person on the device', () => {
  vi.useFakeTimers();
  const typed = (minutesAgo: number) => ({
    email: 'a@example.com',
    typedAt: Date.now() - minutesAgo * 60_000,
    sent: null,
  });
  const recent = typed(9);
  expect(readSignInDraft(JSON.stringify(recent))).toEqual(recent);
  expect(readSignInDraft(JSON.stringify(typed(10))).email).toBe('');
  expect(readSignInDraft(JSON.stringify({ ...recent, sent: {} })).email).toBe('');
});

it('waits for a code only while it can still work', () => {
  const at = 60 * 60_000;
  const draft = { email: 'a@example.com', typedAt: at, sent: { to: 'a@example.com', at } };
  expect(waitsForCode(draft, at + 9 * 60_000)).toBe(true);
  expect(waitsForCode(draft, at + 10 * 60_000)).toBe(false);
  expect(waitsForCode({ ...draft, sent: null }, at)).toBe(false);
});
