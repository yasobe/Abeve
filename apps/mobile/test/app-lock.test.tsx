import {
  appLockKey,
  createMemoryAuthService,
  createMemoryItemRepository,
  createMemoryUserSettings,
  LOCK_AFTER_MS,
  type AuthService,
  type UnlockResult,
} from '@repo/shared';
import { ConfirmDialog } from '@repo/ui/native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { BackHandler, Text } from 'react-native';
import { AppLockProvider } from '@/app-lock';
import { AppLockSettings } from '@/app-lock-settings';
import { ItemListScreen } from '@/item-list-screen';
import { KEPT_DATA, type TextStorage } from '@/lib/chunked-storage';
import type { DeviceLock } from '@/lib/device-lock.types';
import { createKeptData, itemsKey, settingsKey } from '@/lib/kept-data';
import { SessionProvider, useSession } from '@/session';
import { itemDraftKey } from '@/use-draft';
import appConfig from '../app.json';
import { fakeStorage, renderScreen } from './support';

const ME = 'me';
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const toggle = () => screen.getByRole('switch', { name: 'נעילה בזיהוי פנים או טביעת אצבע' });
const locked = () => screen.findByRole('heading', { name: 'האפליקציה נעולה' });
const isLocked = () => screen.queryByRole('heading', { name: 'האפליקציה נעולה' }) !== null;
/** Finds only what a person can see. */
const isPrivateShown = () => screen.queryByText('משהו פרטי') !== null;

/** A phone that answers what the test says, and that a person can leave. */
function fakeDevice(...answers: UnlockResult[]) {
  let report: (isAway: boolean) => void = () => undefined;
  const ask = jest.fn<Promise<UnlockResult>, [{ reason: string; cancel: string }]>(() =>
    Promise.resolve(answers.shift() ?? 'cancelled'),
  );
  const device = {
    canRecognise: jest.fn(() => Promise.resolve(true)),
    ask,
    hideFromAppList: jest.fn<Promise<void>, [boolean]>(() => Promise.resolve()),
    onAwayChange: (run: typeof report) => {
      report = run;
      return () => undefined;
    },
  } satisfies DeviceLock;
  const move = (isAway: boolean) =>
    act(async () => {
      report(isAway);
      await Promise.resolve();
    });
  return { ...device, leave: () => move(true), comeBack: () => move(false) };
}

interface ShowOptions {
  device?: DeviceLock | null;
  storage?: TextStorage;
  userId?: string | null;
  signOut?: () => Promise<void>;
}
const app = ({
  device = null,
  storage = fakeStorage(),
  userId = ME,
  signOut = () => Promise.resolve(),
}: ShowOptions) => (
  <AppLockProvider auth={{ signOut }} device={device} storage={storage} userId={userId}>
    <Text>משהו פרטי</Text>
    <AppLockSettings />
    <ConfirmDialog
      cancelLabel="לא"
      confirmLabel="כן"
      isOpen
      onCancel={() => undefined}
      onConfirm={() => undefined}
      text="חלון עם משהו פרטי"
      title="חלון"
    />
  </AppLockProvider>
);
const isWindowShown = () => screen.queryByText('חלון עם משהו פרטי') !== null;
const withLock = () => fakeStorage({ [appLockKey(ME)]: 'on', [itemDraftKey(ME)]: 'a draft' });

let now = 1_000_000;
beforeEach(() => {
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe('without the lock', () => {
  it('is off until the person turns it on, and nothing is asked', async () => {
    const device = fakeDevice();
    await renderScreen(app({ device }));
    await waitFor(() => {
      expect(isPrivateShown()).toBe(true);
    });
    expect(toggle()).not.toBeChecked();
    await device.leave();
    expect(isPrivateShown()).toBe(true);
    now += LOCK_AFTER_MS * 10;
    await device.comeBack();
    expect(isPrivateShown()).toBe(true);
    expect(device.ask).not.toHaveBeenCalled();
    expect(device.hideFromAppList).not.toHaveBeenCalled();
  });

  it.each([
    ['a browser', { device: null, storage: withLock() }],
    ['a guest', { device: fakeDevice(), storage: withLock(), userId: null }],
  ])('%s has no lock and no choice', async (_who, options) => {
    await renderScreen(app(options));
    expect(isPrivateShown()).toBe(true);
    expect(screen.queryByRole('switch')).toBeNull();
  });
});

describe('the choice in the settings', () => {
  it('turns on only after the phone recognised the person, and is kept', async () => {
    const device = fakeDevice('unlocked');
    const storage = fakeStorage();
    await renderScreen(app({ device, storage }));
    await fireEvent.press(await screen.findByRole('switch'));
    await waitFor(() => {
      expect(toggle()).toBeChecked();
    });
    expect(storage.entries.has(appLockKey(ME))).toBe(true);
    expect(isPrivateShown()).toBe(true);
    expect(device.hideFromAppList).toHaveBeenLastCalledWith(true);
  });

  it.each([
    ['cancelled', /הזיהוי בוטל/],
    ['failed', /הזיהוי לא הצליח/],
  ] as const)('stays off when the answer is %s, and says so', async (answer, text) => {
    const storage = fakeStorage();
    await renderScreen(app({ device: fakeDevice(answer), storage }));
    await fireEvent.press(await screen.findByRole('switch'));
    expect(await screen.findByText(text)).toBeTruthy();
    expect(toggle()).not.toBeChecked();
    expect(storage.entries.size).toBe(0);
  });

  it('explains when nothing is set up on the phone, without asking', async () => {
    const device = fakeDevice();
    device.canRecognise.mockResolvedValue(false);
    await renderScreen(app({ device }));
    await fireEvent.press(await screen.findByRole('switch'));
    expect(await screen.findByText(/אי אפשר להשתמש בזיהוי/)).toBeTruthy();
    expect(device.ask).not.toHaveBeenCalled();
  });

  it('stays off when the phone could not keep it', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const storage = { ...fakeStorage(), setItem: () => Promise.reject(new Error('full')) };
    await renderScreen(app({ device: fakeDevice('unlocked'), storage }));
    await fireEvent.press(await screen.findByRole('switch'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(toggle()).not.toBeChecked();
  });

  it('turns off only after the phone recognised the person', async () => {
    const device = fakeDevice('unlocked', 'cancelled', 'unlocked');
    const storage = withLock();
    await renderScreen(app({ device, storage }));
    await waitFor(() => {
      expect(isPrivateShown()).toBe(true);
    });
    await fireEvent.press(toggle());
    expect(await screen.findByText(/הזיהוי בוטל/)).toBeTruthy();
    expect(storage.entries.has(appLockKey(ME))).toBe(true);
    await fireEvent.press(toggle());
    await waitFor(() => {
      expect(toggle()).not.toBeChecked();
    });
    expect(storage.entries.has(appLockKey(ME))).toBe(false);
    expect(device.hideFromAppList).toHaveBeenLastCalledWith(false);
  });
});

describe('opening the app', () => {
  it('asks once, and shows nothing private when the answer is no', async () => {
    const device = fakeDevice('cancelled', 'failed', 'unavailable', 'unlocked');
    await renderScreen(app({ device, storage: withLock() }));
    await locked();
    expect(await screen.findByText(/הזיהוי בוטל/)).toBeTruthy();
    expect(isPrivateShown()).toBe(false);
    expect(isWindowShown()).toBe(false);
    expect(device.ask).toHaveBeenCalledTimes(1);
    await press('פתיחת הנעילה');
    expect(await screen.findByText(/הזיהוי לא הצליח/)).toBeTruthy();
    await press('פתיחת הנעילה');
    expect(await screen.findByText(/אין כרגע בטלפון/)).toBeTruthy();
    expect(isPrivateShown()).toBe(false);
    await press('פתיחת הנעילה');
    await waitFor(() => {
      expect(isPrivateShown()).toBe(true);
    });
    expect(isWindowShown()).toBe(true);
    expect(isLocked()).toBe(false);
  });

  it('shows nothing private while the choice is read, and locks when it cannot be read', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let fail: (error: Error) => void = () => undefined;
    const storage = {
      ...fakeStorage(),
      getItem: () =>
        new Promise<string | null>((_resolve, reject) => {
          fail = reject;
        }),
    };
    await renderScreen(app({ device: fakeDevice(), storage }));
    expect(isPrivateShown()).toBe(false);
    expect(isWindowShown()).toBe(false);
    fail(new Error('broken'));
    await locked();
  });

  it('covers the kept data, also without internet, until the phone recognises the person', async () => {
    const storage = withLock();
    const last = createKeptData(storage);
    await last.open(ME);
    const item = {
      id: '00000000-0000-4000-8000-000000000000',
      title: 'פריט שמור',
      createdAt: '2026-01-01T09:00:00.000Z',
    };
    last.client.setQueryData(itemsKey(ME), {
      pages: [{ items: [item], hasMore: false }],
      pageParams: [null],
    });

    const { client, open } = createKeptData(storage);
    await open(ME);
    const repository = createMemoryItemRepository();
    // No answer, as without internet.
    jest.spyOn(repository, 'listPage').mockReturnValue(new Promise(() => undefined));
    await renderScreen(
      <AppLockProvider
        auth={{ signOut: () => Promise.resolve() }}
        device={fakeDevice('cancelled', 'unlocked')}
        storage={storage}
        userId={ME}
      >
        <ItemListScreen
          isSampleData={false}
          onNew={jest.fn()}
          repository={repository}
          storage={storage}
          userId={ME}
        />
      </AppLockProvider>,
      { client },
    );
    expect(screen.queryByText('פריט שמור')).toBeNull();
    await locked();
    expect(await screen.findByText(/הזיהוי בוטל/)).toBeTruthy();
    expect(screen.queryByText('פריט שמור')).toBeNull();
    await press('פתיחת הנעילה');
    expect(await screen.findByText('פריט שמור')).toBeTruthy();
  });

  it('stays locked when asking the phone fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const device = fakeDevice();
    device.ask.mockRejectedValue(new Error('broken'));
    await renderScreen(app({ device, storage: withLock() }));
    expect(await screen.findByText(/הזיהוי לא הצליח/)).toBeTruthy();
    expect(isPrivateShown()).toBe(false);
  });

  it('locks again for another person', async () => {
    const device = fakeDevice('unlocked');
    const storage = fakeStorage({ [appLockKey(ME)]: 'on', [appLockKey('other')]: 'on' });
    const view = await renderScreen(app({ device, storage }));
    await waitFor(() => {
      expect(isPrivateShown()).toBe(true);
    });
    await view.showInstead(app({ device, storage, userId: 'other' }));
    await locked();
    expect(isPrivateShown()).toBe(false);
  });
});

describe('leaving the app and coming back', () => {
  async function openLocked(...answers: UnlockResult[]) {
    const device = fakeDevice('unlocked', ...answers);
    await renderScreen(app({ device, storage: withLock() }));
    await waitFor(() => {
      expect(isPrivateShown()).toBe(true);
    });
    return device;
  }

  it('is covered while away, and opens by itself after a short time', async () => {
    const device = await openLocked();
    await device.leave();
    expect(isPrivateShown()).toBe(false);
    expect(isWindowShown()).toBe(false);
    now += LOCK_AFTER_MS - 1;
    await device.comeBack();
    expect(isPrivateShown()).toBe(true);
    expect(device.ask).toHaveBeenCalledTimes(1);
  });

  it('is locked after a long time, and asks once', async () => {
    const device = await openLocked('cancelled');
    await device.leave();
    now += LOCK_AFTER_MS;
    await device.comeBack();
    await locked();
    expect(isPrivateShown()).toBe(false);
    expect(device.ask).toHaveBeenCalledTimes(2);
  });

  it('does not add up short times', async () => {
    const device = await openLocked();
    for (let i = 0; i < 3; i++) {
      await device.leave();
      now += LOCK_AFTER_MS - 1;
      await device.comeBack();
    }
    expect(isPrivateShown()).toBe(true);
  });

  it('asks again when a person comes back to a locked app', async () => {
    const device = await openLocked('cancelled', 'unlocked');
    await device.leave();
    now += LOCK_AFTER_MS;
    await device.comeBack();
    await locked();
    await device.leave();
    await device.comeBack();
    await waitFor(() => {
      expect(isPrivateShown()).toBe(true);
    });
  });

  // Android may show the passcode as a screen of its own, and then the app was "left".
  it.each([
    ['before', 'cancelled', false],
    ['after', 'cancelled', false],
    ['before', 'unlocked', true],
    ['after', 'unlocked', true],
  ] as const)(
    'does not ask in a circle when the answer comes %s the return: %s',
    async (when, answer, isOpen) => {
      const device = await openLocked();
      let reply: (result: UnlockResult) => void = () => undefined;
      device.ask.mockImplementation(
        () =>
          new Promise((resolve) => {
            reply = resolve;
          }),
      );
      await device.leave();
      now += LOCK_AFTER_MS;
      await device.comeBack();
      await locked();
      await device.leave();
      now += LOCK_AFTER_MS;
      const answerNow = () =>
        act(async () => {
          reply(answer);
          await Promise.resolve();
        });
      if (when === 'before') await answerNow();
      await device.comeBack();
      if (when === 'after') await answerNow();
      expect(isPrivateShown()).toBe(isOpen);
      expect(isLocked()).toBe(!isOpen);
      expect(device.ask).toHaveBeenCalledTimes(2);
    },
  );

  it('locks after a long time also when the answer came after the person left', async () => {
    const device = await openLocked();
    await device.leave();
    now += LOCK_AFTER_MS;
    let reply: (result: UnlockResult) => void = () => undefined;
    device.ask.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          reply = resolve;
        }),
    );
    await device.comeBack();
    await device.leave();
    await act(async () => {
      reply('unlocked');
      await Promise.resolve();
    });
    now += LOCK_AFTER_MS;
    await device.comeBack();
    await locked();
    expect(isPrivateShown()).toBe(false);
    expect(device.ask).toHaveBeenCalledTimes(3);
  });

  it('the back button leaves the app, and does not move the screens under the lock', async () => {
    const listen = jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation(() => ({ remove: () => undefined }));
    const exit = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => undefined);
    await renderScreen(app({ device: fakeDevice(), storage: withLock() }));
    await locked();
    const onBack = listen.mock.calls[0]?.[1] as () => boolean;
    expect(onBack()).toBe(true);
    expect(exit).toHaveBeenCalledTimes(1);
  });
});

describe('signing out of a locked app', () => {
  it('forgets the lock and what was typed', async () => {
    const storage = withLock();
    const signOut = jest.fn(() => Promise.resolve());
    await renderScreen(app({ device: fakeDevice(), storage, signOut }));
    await screen.findByText(/הזיהוי בוטל/);
    await press('יציאה');
    await waitFor(() => {
      expect(storage.entries.size).toBe(0);
    });
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('deletes what the device keeps of the account, like every way out', async () => {
    const storage = fakeStorage();
    const auth = createMemoryAuthService({ signedInAs: 'a@example.com' });
    const userId = (await auth.currentUser())?.id ?? '';
    const kept = createKeptData(storage);
    await kept.open(userId);
    kept.client.setQueryData(settingsKey(userId), await createMemoryUserSettings().get());
    storage.entries.set(appLockKey(userId), 'on');
    expect(storage.entries.has(KEPT_DATA)).toBe(true);

    const device = fakeDevice();
    const onAppActive = () => () => undefined;
    const setActive = () => undefined;
    const onGuest = () => void kept.clear();
    function Locked({ of }: { of: AuthService }) {
      const { user } = useSession();
      return (
        <AppLockProvider auth={of} device={device} storage={storage} userId={user?.id ?? null}>
          <Text>{user === null ? 'אף אחד' : 'משהו פרטי'}</Text>
        </AppLockProvider>
      );
    }
    await renderScreen(
      <SessionProvider
        auth={auth}
        notifications={null}
        onAppActive={onAppActive}
        onGuest={onGuest}
        onUser={kept.open}
        setActive={setActive}
      >
        <Locked of={auth} />
      </SessionProvider>,
    );
    await screen.findByText(/הזיהוי בוטל/);
    await press('יציאה');
    expect(await screen.findByText('אף אחד')).toBeTruthy();
    await waitFor(() => {
      expect(storage.entries.size).toBe(0);
    });
    expect(kept.client.getQueryData(settingsKey(userId))).toBeUndefined();
  });

  it('keeps the lock when it did not work, and says so', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const storage = withLock();
    const signOut = () => Promise.reject(new Error('no internet'));
    await renderScreen(app({ device: fakeDevice(), storage, signOut }));
    await screen.findByText(/הזיהוי בוטל/);
    await press('יציאה');
    await waitFor(() => {
      expect(screen.getAllByRole('alert')).toHaveLength(2);
    });
    expect(storage.entries.has(appLockKey(ME))).toBe(true);
    expect(isPrivateShown()).toBe(false);
  });
});

it('the app may ask for a face on an iPhone: expo-secure-store would delete the permission', () => {
  const names = appConfig.expo.plugins.map((plugin) =>
    typeof plugin === 'string' ? plugin : plugin[0],
  );
  // The last plugin in the list runs first, so the one that writes the text comes before.
  expect(names).toContain('expo-local-authentication');
  expect(names.indexOf('expo-local-authentication')).toBeLessThan(
    names.indexOf('expo-secure-store'),
  );
});
