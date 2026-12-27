import { createMemoryItemRepository, type ItemRepository } from '@repo/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { OfflineBanner } from '@/connection';
import { NewItemScreen } from '@/new-item-screen';
import { fakeStorage, renderScreen } from './support';

const TITLE = 'מה שהקלדתי';

let ids = 0;
const newId = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = async (title: string) =>
  fireEvent.changeText(await screen.findByLabelText(/^שם/), title);
const typed = () => screen.getByLabelText('שם').props['value'] as string;

async function show({
  repository = createMemoryItemRepository(),
  storage = fakeStorage(),
  userId = 'user-1',
}: {
  repository?: ItemRepository;
  storage?: ReturnType<typeof fakeStorage>;
  userId?: string;
} = {}) {
  const onClose = jest.fn();
  const view = await renderScreen(
    <>
      <OfflineBanner />
      <NewItemScreen
        newId={newId}
        onClose={onClose}
        repository={repository}
        storage={storage}
        userId={userId}
      />
    </>,
  );
  await screen.findByLabelText('שם');
  return { ...view, onClose, repository, storage };
}

it('saves, closes, and starts empty the next time', async () => {
  const { onClose, repository, storage } = await show();
  await type(TITLE);
  await press('שמירה');
  await waitFor(() => {
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  expect((await repository.list()).map(({ title }) => title)).toEqual([TITLE]);
  expect(storage.entries.size).toBe(0);
});

it('explains an empty name, and does not send it', async () => {
  const { onClose, repository } = await show();
  await press('שמירה');
  expect(screen.getByText(/צריך שם/)).toBeTruthy();
  await type('   ');
  await press('שמירה');
  expect(screen.getByText(/צריך שם/)).toBeTruthy();
  expect(await repository.list()).toEqual([]);
  expect(onClose).not.toHaveBeenCalled();
});

it('without internet it says so, keeps the text, and saves it on the next try', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const repository = createMemoryItemRepository();
  const create = jest.spyOn(repository, 'create').mockRejectedValueOnce(new Error('offline'));
  const { onClose, setOnline } = await show({ repository });
  await act(() => {
    setOnline(false);
  });
  expect(screen.getByText(/אין חיבור לאינטרנט\. מה שהקלדת נשמר/)).toBeTruthy();
  await type(TITLE);
  await press('שמירה');
  expect(await screen.findByText(/זה עוד לא נשמר/)).toBeTruthy();
  expect(typed()).toBe(TITLE);

  await act(() => {
    setOnline(true);
  });
  expect(screen.queryByText(/מה שהקלדת נשמר/)).toBeNull();
  await press('ניסיון נוסף');
  await waitFor(() => {
    expect(onClose).toHaveBeenCalled();
  });
  // The same id both times, so an answer that was lost does not create two items.
  const [first, second] = create.mock.calls;
  expect(first).toEqual(second);
  log.mockRestore();
});

it('gives changed text a new id, so it never disappears behind the first one', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const repository = createMemoryItemRepository();
  const create = jest.spyOn(repository, 'create').mockRejectedValueOnce(new Error('lost answer'));
  await show({ repository });
  await type('a');
  await press('שמירה');
  await screen.findByText(/לא נשמר/);
  await type('b');
  await press('שמירה');
  await waitFor(() => {
    expect(create).toHaveBeenCalledTimes(2);
  });
  expect(create.mock.calls[0]?.[0].id).not.toBe(create.mock.calls[1]?.[0].id);
  log.mockRestore();
});

it('returns what was typed after the app was closed, only to the same person', async () => {
  const storage = fakeStorage();
  const { unmount } = await show({ storage });
  await type(TITLE);
  await unmount();

  const other = await show({ storage, userId: 'user-2' });
  expect(typed()).toBe('');
  await other.unmount();

  await show({ storage });
  expect(typed()).toBe(TITLE);
});

describe('a slow save', () => {
  async function saveSlowly() {
    const repository = createMemoryItemRepository();
    const create = repository.create.bind(repository);
    let finish: () => void = () => undefined;
    const answer = new Promise<void>((resolve) => {
      finish = resolve;
    });
    jest.spyOn(repository, 'create').mockImplementation(async (item) => {
      const saved = await create(item);
      await answer;
      return saved;
    });
    const view = await show({ repository });
    await type(TITLE);
    await press('שמירה');
    return { ...view, finish };
  }

  it('does not accept text that would be thrown away', async () => {
    const { onClose, finish } = await saveSlowly();
    expect(screen.getByLabelText('שם')).toHaveProp('editable', false);
    await act(finish);
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('leaves the next screen, and what was typed there, alone', async () => {
    const { onClose, finish, unmount, storage } = await saveSlowly();
    await unmount();
    const next = await show({ storage });
    await type('משהו אחר');
    await act(finish);
    // Only when it was sent. The answer closes nothing.
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(next.onClose).not.toHaveBeenCalled();
    await next.unmount();
    await show({ storage });
    expect(typed()).toBe('משהו אחר');
  });
});
