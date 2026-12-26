import { createMemoryItemRepository, type ItemRepository } from '@repo/shared';
import { fireEvent, screen } from '@testing-library/react-native';
import { ItemListScreen } from '@/item-list-screen';
import { renderScreen } from './support';

const ITEM = {
  id: '33333333-3333-4333-8333-333333333333',
  title: 'Item לבדיקה',
  createdAt: '2026-01-01T09:00:00.000Z',
};
const show = (repository: ItemRepository, isSampleData = false) =>
  renderScreen(
    <ItemListScreen isSampleData={isSampleData} onNew={jest.fn()} repository={repository} />,
  );

it('shows items and marks sample data', async () => {
  await show(createMemoryItemRepository([ITEM]), true);
  expect(await screen.findByText('Item לבדיקה')).toBeTruthy();
  expect(screen.getByText(/נתונים זמניים/)).toBeTruthy();
});

it('explains an empty list', async () => {
  await show(createMemoryItemRepository());
  expect(await screen.findByText('אין עדיין Items.')).toBeTruthy();
  expect(screen.queryByText(/נתונים זמניים/)).toBeNull();
});

describe('when loading fails', () => {
  const list = jest.fn<ReturnType<ItemRepository['list']>, []>();
  const repository: ItemRepository = { list, create: () => Promise.reject(new Error('unused')) };
  let log: jest.SpyInstance;
  beforeEach(() => {
    list.mockReset();
    log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    log.mockRestore();
  });

  it('shows an error and recovers after a retry', async () => {
    list.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([ITEM]);
    await show(repository);
    expect(await screen.findByText('לא הצלחנו לטעון את הנתונים.')).toBeTruthy();
    // An error is not an empty list.
    expect(screen.queryByText('אין עדיין Items.')).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'ניסיון נוסף' }));
    expect(await screen.findByText('Item לבדיקה')).toBeTruthy();
    expect(screen.queryByText('לא הצלחנו לטעון את הנתונים.')).toBeNull();
  });

  it('tries again by itself when the internet comes back', async () => {
    list.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([ITEM]);
    const { setOnline } = await show(repository);
    await screen.findByText('לא הצלחנו לטעון את הנתונים.');
    setOnline(false);
    setOnline(true);
    expect(await screen.findByText('Item לבדיקה')).toBeTruthy();
  });

  it('keeps the list that is already on the screen', async () => {
    list.mockResolvedValueOnce([ITEM]).mockRejectedValueOnce(new Error('offline'));
    const { setOnline } = await show(repository);
    await screen.findByText('Item לבדיקה');
    setOnline(false);
    setOnline(true);
    expect(await screen.findByText('לא הצלחנו לטעון את הנתונים.')).toBeTruthy();
    expect(screen.getByText('Item לבדיקה')).toBeTruthy();
  });
});
