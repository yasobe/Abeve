import {
  createMemoryItemRepository,
  TooManyItemsError,
  type ItemPage,
  type PagedItemRepository,
} from '@repo/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ItemListScreen } from '@/item-list-screen';
import { createKeptData } from '@/lib/kept-data';
import { NewItemScreen } from '@/new-item-screen';
import { fakeStorage, renderScreen } from './support';

const ITEM = {
  id: '33333333-3333-4333-8333-333333333333',
  title: 'Item לבדיקה',
  createdAt: '2026-01-01T09:00:00.000Z',
};
const USER_ID = 'user-1';
const page = (items: ItemPage['items'], hasMore = false): ItemPage => ({ items, hasMore });
const show = (
  repository: PagedItemRepository,
  isSampleData = false,
  client = createKeptData(fakeStorage()).client,
) =>
  renderScreen(
    <ItemListScreen
      isSampleData={isSampleData}
      onNew={jest.fn()}
      repository={repository}
      storage={fakeStorage()}
      userId={USER_ID}
    />,
    { client },
  );

it('shows items and marks sample data', async () => {
  await show(createMemoryItemRepository([ITEM]), true);
  expect(await screen.findByText('Item לבדיקה')).toBeTruthy();
  expect(screen.getByText(/נתונים זמניים/)).toBeTruthy();
});

it('explains an empty list', async () => {
  await show(createMemoryItemRepository());
  expect(await screen.findByText('אין עדיין פריטים.')).toBeTruthy();
  expect(screen.queryByText(/נתונים זמניים/)).toBeNull();
});

describe('when loading fails', () => {
  const list = jest.fn<Promise<ItemPage>, []>();
  const unused = () => Promise.reject(new Error('unused'));
  const repository: PagedItemRepository = { listPage: list, list: unused, create: unused };
  let log: jest.SpyInstance;
  beforeEach(() => {
    list.mockReset();
    log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    log.mockRestore();
  });

  it('shows an error and recovers after a retry', async () => {
    list.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(page([ITEM]));
    await show(repository);
    expect(await screen.findByText('לא הצלחנו לטעון את הנתונים.')).toBeTruthy();
    // An error is not an empty list.
    expect(screen.queryByText('אין עדיין פריטים.')).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'ניסיון נוסף' }));
    expect(await screen.findByText('Item לבדיקה')).toBeTruthy();
    expect(screen.queryByText('לא הצלחנו לטעון את הנתונים.')).toBeNull();
  });

  it('tries again by itself when the internet comes back', async () => {
    list.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(page([ITEM]));
    const { setOnline } = await show(repository);
    await screen.findByText('לא הצלחנו לטעון את הנתונים.');
    setOnline(false);
    setOnline(true);
    expect(await screen.findByText('Item לבדיקה')).toBeTruthy();
  });

  it('keeps the list that is already on the screen', async () => {
    list.mockResolvedValueOnce(page([ITEM])).mockRejectedValueOnce(new Error('offline'));
    const { setOnline } = await show(repository);
    await screen.findByText('Item לבדיקה');
    setOnline(false);
    setOnline(true);
    expect(await screen.findByText('לא הצלחנו לטעון את הנתונים.')).toBeTruthy();
    expect(screen.getByText('Item לבדיקה')).toBeTruthy();
  });
});

const button = (name: string) => screen.getByRole('button', { name });
const manyItems = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    ...ITEM,
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    title: `Item ${String(i + 1)}`,
  }));

describe('a long list', () => {
  it('loads the next part on request, and then there is no more', async () => {
    await show(createMemoryItemRepository(manyItems(25)));
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.queryByText('Item 21')).toBeNull();
    await fireEvent.press(button('עוד'));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'עוד' })).toBeNull();
    });
    // It is here without asking the server: the list draws only the entries near the screen.
    await fireEvent.changeText(screen.getByLabelText('חיפוש ברשימה'), 'Item 25');
    expect(screen.getByText('Item 25')).toBeTruthy();
  });

  it('keeps what is shown when the next part failed, and tries only that part again', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = createMemoryItemRepository(manyItems(25));
    await show(repository);
    await screen.findByText('Item 1');
    const listPage = jest.spyOn(repository, 'listPage').mockRejectedValueOnce(new Error('offline'));
    await fireEvent.press(button('עוד'));
    expect(await screen.findByText('לא הצלחנו לטעון את הנתונים.')).toBeTruthy();
    expect(screen.getByText('Item 1')).toBeTruthy();
    await fireEvent.press(button('ניסיון נוסף'));
    await waitFor(() => {
      expect(screen.queryByText('לא הצלחנו לטעון את הנתונים.')).toBeNull();
    });
    expect(listPage).toHaveBeenCalledTimes(2);
    expect(listPage.mock.calls[1]?.[0]?.after).toMatchObject({ title: 'Item 20' });
    log.mockRestore();
  });
});

describe('search', () => {
  const type = (text: string) => fireEvent.changeText(screen.getByLabelText('חיפוש ברשימה'), text);

  it('shows matches that are already here at once, and then the ones of the server', async () => {
    const repository = createMemoryItemRepository(manyItems(25));
    await show(repository);
    await screen.findByText('Item 1');
    const listPage = jest.spyOn(repository, 'listPage');
    await type('ITEM 2');
    // Before any request: the ones of the first page.
    expect(screen.getByText('Item 20')).toBeTruthy();
    expect(screen.queryByText('Item 1')).toBeNull();
    expect(listPage).not.toHaveBeenCalled();
    expect(await screen.findByText('Item 25')).toBeTruthy();
    expect(listPage).toHaveBeenCalledTimes(1);
    await type('');
    expect(await screen.findByText('Item 1')).toBeTruthy();
  });

  it('keeps the matches that are here when the server did not answer, and says so', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = createMemoryItemRepository(manyItems(25));
    await show(repository);
    await screen.findByText('Item 1');
    jest.spyOn(repository, 'listPage').mockRejectedValueOnce(new Error('offline'));
    await type('Item 2');
    expect(await screen.findByText('לא הצלחנו לטעון את הנתונים.')).toBeTruthy();
    expect(screen.getByText('Item 20')).toBeTruthy();
    expect(screen.queryByText('Item 1')).toBeNull();
    expect(screen.queryByText('לא נמצאו פריטים כאלה.')).toBeNull();
    await fireEvent.press(button('ניסיון נוסף'));
    expect(await screen.findByText('Item 25')).toBeTruthy();
    log.mockRestore();
  });

  it('says that nothing was found only after the server answered', async () => {
    const repository = createMemoryItemRepository([ITEM]);
    await show(repository);
    await screen.findByText(ITEM.title);
    await type('אין כזה');
    expect(screen.queryByText('לא נמצאו פריטים כאלה.')).toBeNull();
    expect(await screen.findByText('לא נמצאו פריטים כאלה.')).toBeTruthy();
    // Not the sentence of an empty account, and the search can still be changed.
    expect(screen.queryByText('אין עדיין פריטים.')).toBeNull();
    expect(screen.getByLabelText('חיפוש ברשימה')).toBeTruthy();
  });

  it('is not offered in an empty list', async () => {
    await show(createMemoryItemRepository());
    await screen.findByText('אין עדיין פריטים.');
    expect(screen.queryByLabelText('חיפוש ברשימה')).toBeNull();
  });
});

describe('saving in the background', () => {
  const NEW = '44444444-4444-4444-8444-444444444444';
  /** The form and the list next to each other, as if the person already went back. */
  async function saveNew(repository: PagedItemRepository) {
    const storage = fakeStorage();
    const view = await renderScreen(
      <>
        <NewItemScreen
          newId={() => NEW}
          onClose={jest.fn()}
          repository={repository}
          storage={storage}
          userId={USER_ID}
        />
        <ItemListScreen
          isSampleData={false}
          onNew={jest.fn()}
          repository={repository}
          storage={storage}
          userId={USER_ID}
        />
      </>,
    );
    await screen.findByText(ITEM.title);
    await fireEvent.changeText(screen.getByLabelText('שם'), 'חדש');
    await fireEvent.press(button('שמירה'));
    return { ...view, storage };
  }

  it('shows the item before the server answered, and once after it', async () => {
    const repository = createMemoryItemRepository([ITEM]);
    const create = repository.create.bind(repository);
    let answer: () => void = () => undefined;
    jest.spyOn(repository, 'create').mockImplementation(async (item) => {
      const saved = await create(item);
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return saved;
    });
    await saveNew(repository);
    expect(await screen.findByText('נשמר עכשיו')).toBeTruthy();
    expect(screen.getAllByText('חדש')).toHaveLength(1);
    await act(() => {
      answer();
    });
    await waitFor(() => {
      expect(screen.queryByText('נשמר עכשיו')).toBeNull();
    });
    expect(screen.getAllByText('חדש')).toHaveLength(1);
  });

  it('takes the item back when it failed, and trying again creates only one', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = createMemoryItemRepository([ITEM]);
    const create = repository.create.bind(repository);
    // The server saved it, and the answer was lost.
    jest.spyOn(repository, 'create').mockImplementationOnce(async (item) => {
      await create(item);
      throw new Error('lost answer');
    });
    const { storage } = await saveNew(repository);
    expect(await screen.findByText(/חדש.*לא נשמר\. אפשר לנסות שוב/)).toBeTruthy();
    expect(screen.queryByText('נשמר עכשיו')).toBeNull();
    expect(storage.entries.size).toBe(1);
    const [again] = screen.getAllByRole('button', { name: 'ניסיון נוסף' }).slice(-1);
    if (again) await fireEvent.press(again);
    await waitFor(() => {
      expect(screen.queryByText(/חדש.*לא נשמר/)).toBeNull();
    });
    expect((await repository.list()).filter(({ id }) => id === NEW)).toHaveLength(1);
    expect(storage.entries.size).toBe(0);
    log.mockRestore();
  });

  it('explains a full list, without offering to try again', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = createMemoryItemRepository([ITEM]);
    jest.spyOn(repository, 'create').mockRejectedValue(new TooManyItemsError());
    await saveNew(repository);
    // In the form, and in the list.
    expect(await screen.findAllByText(/אפשר לשמור עד .?1000.? פריטים/)).toHaveLength(2);
    expect(log).not.toHaveBeenCalled();
    await fireEvent.press(button('סגירה'));
    await waitFor(() => {
      expect(screen.queryByText(/אפשר לשמור עד/)).toBeNull();
    });
    log.mockRestore();
  });
});
