import { OPEN, type AppStatus } from '@repo/shared';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AppGate } from '@/app-gate';
import { renderScreen } from './support';

const closed: AppStatus = { ...OPEN, isUnderMaintenance: true };
const old: AppStatus = {
  ...OPEN,
  minimumVersion: '1.2.0',
  storeUrls: { ios: 'https://apps.apple.com/app/id1', android: '' },
};

async function show(first: AppStatus | Error, { hasStore = true } = {}) {
  const answer = (value: AppStatus | Error) =>
    value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
  const loadStatus = jest.fn(() => answer(first));
  const update = jest.fn(() => Promise.resolve());
  const updaterFor = jest.fn(() => (hasStore ? update : null));
  let setActive: (isActive: boolean) => void = () => undefined;
  const onAppActive = (run: (isActive: boolean) => void) => {
    setActive = run;
    return () => undefined;
  };
  await renderScreen(
    <AppGate
      loadStatus={loadStatus}
      onAppActive={onAppActive}
      updaterFor={updaterFor}
      version="1.1.9"
    >
      <Text>the app</Text>
    </AppGate>,
  );
  return {
    loadStatus,
    update,
    updaterFor,
    next: (value: AppStatus | Error) => loadStatus.mockImplementation(() => answer(value)),
    comeBack: () =>
      act(() => {
        setActive(true);
        return Promise.resolve();
      }),
  };
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

it('shows only the repair, and opens again by a button', async () => {
  const { next } = await show(closed);
  expect(await screen.findByText('חוזרים עוד מעט')).toBeTruthy();
  expect(screen.queryByText('the app')).toBeNull();
  next(OPEN);
  await press('ניסיון נוסף');
  expect(await screen.findByText('the app')).toBeTruthy();
});

it('closes an app that is already open, when the person comes back to it', async () => {
  const { next, comeBack } = await show(OPEN);
  expect(screen.getByText('the app')).toBeTruthy();
  next(closed);
  await comeBack();
  expect(await screen.findByText('חוזרים עוד מעט')).toBeTruthy();
});

it('opens by itself when the repair is over', async () => {
  jest.useFakeTimers();
  try {
    const { next } = await show(closed);
    expect(await screen.findByText('חוזרים עוד מעט')).toBeTruthy();
    next(OPEN);
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    expect(screen.getByText('the app')).toBeTruthy();
  } finally {
    jest.useRealTimers();
  }
});

it('sends an old app to the store', async () => {
  const { update, updaterFor } = await show(old);
  expect(await screen.findByText('צריך לעדכן את האפליקציה')).toBeTruthy();
  await press('לעדכון');
  expect(update).toHaveBeenCalledTimes(1);
  expect(updaterFor).toHaveBeenCalledWith(old.storeUrls);
});

it('says where to update when no address is known', async () => {
  await show(old, { hasStore: false });
  expect(await screen.findByText(/בחנות האפליקציות/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'לעדכון' })).toBeNull();
});

it('stays as it was when the server does not answer', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const { next, comeBack } = await show(new Error('no answer'));
  expect(screen.getByText('the app')).toBeTruthy();
  next(closed);
  await comeBack();
  expect(await screen.findByText('חוזרים עוד מעט')).toBeTruthy();
  next(new Error('no answer'));
  await comeBack();
  expect(screen.getByText('חוזרים עוד מעט')).toBeTruthy();
  log.mockRestore();
});

it('says where to update when the store does not open', async () => {
  const { update } = await show(old);
  await screen.findByText('צריך לעדכן את האפליקציה');
  expect(screen.queryByText('אפשר לעדכן בחנות האפליקציות של הטלפון.')).toBeNull();
  update.mockRejectedValueOnce(new Error('no store'));
  await press('לעדכון');
  expect(await screen.findByText('אפשר לעדכן בחנות האפליקציות של הטלפון.')).toBeTruthy();
});
