import { expect, it } from 'vitest';
import { readItemDraft, readSignInDraft, waitsForCode } from './drafts';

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
  const typed = (minutesAgo: number) => ({
    email: 'a@example.com',
    typedAt: Date.now() - minutesAgo * 60_000,
    sent: null,
  });
  const recent = typed(9);
  expect(readSignInDraft(JSON.stringify(recent))).toEqual(recent);
  expect(readSignInDraft(JSON.stringify(typed(10))).email).toBe('');
});

it('waits for a code only while it can still work', () => {
  const draft = { email: 'a@example.com', typedAt: 1000, sent: { to: 'a@example.com', at: 1000 } };
  expect(waitsForCode(draft, 1000 + 9 * 60_000)).toBe(true);
  expect(waitsForCode(draft, 1000 + 10 * 60_000)).toBe(false);
  expect(waitsForCode({ ...draft, sent: null }, 1000)).toBe(false);
});
