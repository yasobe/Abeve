import { createMemoryItemRepository, type ItemRepository } from '@repo/shared';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ItemListScreen } from '@/item-list-screen';

const ITEM = {
  id: '33333333-3333-4333-8333-333333333333',
  title: 'Item לבדיקה',
  createdAt: '2026-01-01T09:00:00.000Z',
};

it('shows items and marks sample data', async () => {
  await render(<ItemListScreen repository={createMemoryItemRepository([ITEM])} isSampleData />);
  expect(await screen.findByText('Item לבדיקה')).toBeTruthy();
  expect(screen.getByText(/נתונים זמניים/)).toBeTruthy();
});

it('explains an empty list', async () => {
  await render(<ItemListScreen repository={createMemoryItemRepository()} isSampleData={false} />);
  expect(await screen.findByText('אין עדיין Items.')).toBeTruthy();
  expect(screen.queryByText(/נתונים זמניים/)).toBeNull();
});

it('shows an error and recovers after a retry', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const list = jest
    .fn<ReturnType<ItemRepository['list']>, []>()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce([ITEM]);
  const repository: ItemRepository = { list, create: () => Promise.reject(new Error('unused')) };

  await render(<ItemListScreen repository={repository} isSampleData={false} />);
  expect(await screen.findByText('לא הצלחנו לטעון את הנתונים.')).toBeTruthy();
  expect(log).toHaveBeenCalledTimes(1);

  await fireEvent.press(screen.getByRole('button'));
  expect(await screen.findByText('Item לבדיקה')).toBeTruthy();
  log.mockRestore();
});
