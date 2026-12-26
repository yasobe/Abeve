import { removeGuestDrafts } from '@/lib/guest-drafts';

/** The storage of a browser: every kept value is also a property of it. */
function browserWith(values: Record<string, string>): Storage {
  const removeItem = (key: string) => Reflect.deleteProperty(kept, key);
  const kept = { ...values };
  Object.defineProperty(kept, 'removeItem', { enumerable: false, value: removeItem });
  return kept as unknown as Storage;
}
const kept = { 'draft-item.a': 'text', 'draft-item.b': 'text', preferences: '{}' };

it('removes the drafts of everyone from a browser that was signed out', () => {
  const browser = browserWith(kept);
  removeGuestDrafts(browser);
  expect(Object.keys(browser)).toEqual(['preferences']);
});

it('keeps them while a session is still here, for example without internet', () => {
  const browser = browserWith({ ...kept, 'sb-127-auth-token': '{}' });
  removeGuestDrafts(browser);
  expect(Object.keys(browser)).toHaveLength(4);
});
