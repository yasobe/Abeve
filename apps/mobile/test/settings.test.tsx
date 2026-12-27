import {
  appLockKey,
  AuthProblemError,
  createMemoryAuthService,
  createMemoryUserSettings,
  type AuthService,
  type NotificationService,
  type Preferences,
  type UserSettingsRepository,
} from '@repo/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useAccountLocale } from '@/account-locale';
import { AppLockProvider } from '@/app-lock';
import type { DeviceLock } from '@/lib/device-lock.types';
import { createUsageConsent } from '@/lib/usage-consent';
import { SettingsScreen } from '@/settings-screen';
import { itemDraftKey } from '@/use-draft';
import { fakeStorage, renderScreen } from './support';

const EMAIL = 'a@example.com';
const USER = { id: '00000000-0000-4000-9000-000000000001', email: EMAIL };
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

interface ShowOptions {
  auth?: AuthService;
  notifications?: NotificationService | null;
  settings?: UserSettingsRepository;
  locale?: 'he' | 'en' | null;
  preferences?: Partial<Preferences>;
  /** The phone of a person who turned the lock on. */
  device?: DeviceLock | null;
}

async function show({
  auth = createMemoryAuthService({ signedInAs: EMAIL }),
  notifications = null,
  settings = createMemoryUserSettings(),
  locale = null,
  preferences = { locale },
  device = null,
}: ShowOptions = {}) {
  const saveTextFile = jest.fn<Promise<void>, [string, string]>().mockResolvedValue();
  const measure = jest.fn<undefined, [boolean]>();
  const storage = fakeStorage({
    [itemDraftKey(USER.id)]: 'a draft',
    ...(device && { [appLockKey(USER.id)]: 'on' }),
  });
  const usageConsent = createUsageConsent(settings, storage, measure);
  function WithLocale() {
    useAccountLocale(settings, USER.id);
    return (
      <AppLockProvider auth={auth} device={device} storage={storage} userId={USER.id}>
        <SettingsScreen
          auth={auth}
          notifications={notifications}
          onDesign={null}
          saveTextFile={saveTextFile}
          settings={settings}
          storage={storage}
          usageConsent={usageConsent}
          user={USER}
        />
      </AppLockProvider>
    );
  }
  const view = await renderScreen(<WithLocale />, { preferences });
  await screen.findByRole('switch', { name: /התראות בטלפון|Phone notifications/ });
  return { ...view, auth, settings, saveTextFile, storage, measure };
}

describe('display', () => {
  it('changes the language of the screen, the device and the mails', async () => {
    const { settings, store, applyLocale } = await show();
    expect(screen.getByRole('radio', { name: 'עברית' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(store.get()?.locale).toBe('en');
    expect(applyLocale).toHaveBeenLastCalledWith('en');
    await waitFor(async () => {
      expect((await settings.get()).locale).toBe('en');
    });
  });

  it('takes the language of the account on a device where nobody chose', async () => {
    const settings = createMemoryUserSettings();
    await settings.update({ locale: 'en' });
    const { store, unmount } = await show({ settings });
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();

    // Nobody chose it here, so the next account on this device keeps its own language.
    const next = createMemoryUserSettings();
    const update = jest.spyOn(next, 'update');
    const kept = store.get();
    await unmount();
    await show({ settings: next, ...(kept && { preferences: kept }) });
    expect(await screen.findByRole('heading', { name: 'הגדרות' })).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });

  it('sends the language again when the internet comes back', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const settings = createMemoryUserSettings();
    const update = jest.spyOn(settings, 'update').mockRejectedValueOnce(new Error('offline'));
    const { setOnline } = await show({ settings, locale: 'en' });
    await waitFor(() => {
      expect(update).toHaveBeenCalledTimes(1);
    });
    setOnline(false);
    setOnline(true);
    await waitFor(async () => {
      expect((await settings.get()).locale).toBe('en');
    });
    log.mockRestore();
  });

  it('changes to dark, and remembers it', async () => {
    const { store, applyTheme } = await show();
    await fireEvent.press(screen.getByRole('radio', { name: 'כהה' }));
    expect(screen.getByRole('radio', { name: 'כהה' })).toBeChecked();
    expect(store.get()?.theme).toBe('dark');
    expect(applyTheme).toHaveBeenLastCalledWith('dark', '#0f1714');
  });
});

describe('notifications', () => {
  it('turns them off for the account, and back on', async () => {
    const { settings } = await show();
    const toggle = () => screen.getByRole('switch', { name: 'התראות בטלפון' });
    expect(toggle()).toBeChecked();
    await fireEvent.press(toggle());
    await waitFor(() => {
      expect(toggle()).not.toBeChecked();
    });
    expect(await settings.get()).toMatchObject({ pushEnabled: false, emailEnabled: true });
    await fireEvent.press(screen.getByRole('switch', { name: 'עדכונים במייל' }));
    await waitFor(async () => {
      expect(await settings.get()).toMatchObject({ pushEnabled: false, emailEnabled: false });
    });
  });

  it('shows a change before the server answered, and sends quick changes in order', async () => {
    const settings = createMemoryUserSettings();
    const update = settings.update.bind(settings);
    const answers: (() => void)[] = [];
    const sent = jest.spyOn(settings, 'update').mockImplementation(async (changes) => {
      await new Promise<void>((resolve) => answers.push(resolve));
      return update(changes);
    });
    await show({ settings });
    const toggle = () => screen.getByRole('switch', { name: 'התראות בטלפון' });
    await fireEvent.press(toggle());
    expect(toggle()).not.toBeChecked();
    await fireEvent.press(toggle());
    expect(toggle()).toBeChecked();
    expect(sent).toHaveBeenCalledTimes(1);
    await act(() => answers[0]?.());
    await waitFor(() => {
      expect(sent).toHaveBeenCalledTimes(2);
    });
    // The answer about the first one does not move the toggle back.
    expect(toggle()).toBeChecked();
    await act(() => answers[1]?.());
    await waitFor(async () => {
      expect((await settings.get()).pushEnabled).toBe(true);
    });
    expect(toggle()).toBeChecked();
  });

  it('says so when a change was not saved, and shows what is really on', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const settings = createMemoryUserSettings();
    await show({ settings });
    settings.update = () => Promise.reject(new Error('refused'));
    await fireEvent.press(screen.getByRole('switch', { name: 'עדכונים במייל' }));
    expect(await screen.findByText(/משהו השתבש/)).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'עדכונים במייל' })).toBeChecked();
    log.mockRestore();
  });

  it.each([
    ['on', /ההתראות פועלות/],
    ['blocked', /ההתראות חסומות/],
    ['unavailable', /עוד לא מחוברות/],
  ] as const)('asks to turn notifications on, and says they are %s', async (status, sentence) => {
    const register = jest
      .fn<Promise<typeof status>, [{ ask: boolean }]>()
      .mockResolvedValue(status);
    await show({ notifications: { register } });
    await press('הפעלת התראות');
    expect(await screen.findByText(sentence)).toBeTruthy();
    expect(register).toHaveBeenCalledWith({ ask: true });
  });

  it('does not offer notifications where they do not exist', async () => {
    await show();
    expect(screen.queryByText('הפעלת התראות')).toBeNull();
  });
});

describe('privacy', () => {
  const toggle = () => screen.getByRole('switch', { name: 'עזרה בשיפור האפליקציה' });

  it('measures only after the person said yes, and stops when they say no', async () => {
    const { settings, measure } = await show();
    expect(toggle()).not.toBeChecked();
    await fireEvent.press(toggle());
    await waitFor(() => {
      expect(toggle()).toBeChecked();
    });
    expect((await settings.get()).usageConsent).toBe(true);
    expect(measure.mock.calls).toEqual([[true]]);
    await fireEvent.press(toggle());
    await waitFor(() => {
      expect(toggle()).not.toBeChecked();
    });
    expect((await settings.get()).usageConsent).toBe(false);
    expect(measure).toHaveBeenLastCalledWith(false);
  });

  it('stops at once also when saving failed, and says so there', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const settings = createMemoryUserSettings();
    await settings.update({ usageConsent: true });
    const { measure } = await show({ settings });
    settings.update = () => Promise.reject(new Error('offline'));
    await fireEvent.press(toggle());
    expect(await screen.findByText(/משהו השתבש/)).toBeTruthy();
    expect(measure.mock.calls).toEqual([[false]]);
    log.mockRestore();
  });

  it('does not start again because of an answer that came late', async () => {
    const settings = createMemoryUserSettings();
    await settings.update({ usageConsent: true });
    const old = await settings.get();
    let answer: (value: typeof old) => void = () => undefined;
    jest.spyOn(settings, 'get').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const measure = jest.fn<undefined, [boolean]>();
    const consent = createUsageConsent(settings, fakeStorage(), measure);
    const reading = consent.read(USER.id);
    await consent.change(USER.id, false);
    answer(old);
    await reading;
    expect(measure).not.toHaveBeenCalledWith(true);
  });
});

/** Recognises the person every time. */
function phoneWithLock() {
  let report: (isAway: boolean) => void = () => undefined;
  const move = (isAway: boolean) =>
    act(async () => {
      report(isAway);
      await Promise.resolve();
    });
  const device: DeviceLock = {
    canRecognise: () => Promise.resolve(true),
    ask: () => Promise.resolve('unlocked'),
    hideFromAppList: () => Promise.resolve(),
    onAwayChange: (run) => {
      report = run;
      return () => undefined;
    },
  };
  return { device, leave: () => move(true), comeBack: () => move(false) };
}

describe('account', () => {
  it('exports the data to a file', async () => {
    const { saveTextFile } = await show();
    await press('הורדת המידע שלי');
    await waitFor(() => {
      expect(saveTextFile).toHaveBeenCalledWith('my-data.json', expect.stringContaining(EMAIL));
    });
  });

  it('does not offer the file above a covered app, only after the person is back', async () => {
    const auth = createMemoryAuthService({ signedInAs: EMAIL });
    let answer: () => void = () => undefined;
    auth.exportData = () =>
      new Promise((resolve) => {
        answer = () => {
          resolve({ account: { id: USER.id, email: EMAIL } });
        };
      });
    const phone = phoneWithLock();
    const { saveTextFile } = await show({ auth, device: phone.device });
    await press('הורדת המידע שלי');
    await phone.leave();
    await act(async () => {
      answer();
      await Promise.resolve();
    });
    expect(saveTextFile).not.toHaveBeenCalled();
    await phone.comeBack();
    await waitFor(() => {
      expect(saveTextFile).toHaveBeenCalledTimes(1);
    });
  });

  it('deletes only after a second question', async () => {
    const { auth, storage } = await show({ device: phoneWithLock().device });
    expect(storage.entries.has(appLockKey(USER.id))).toBe(true);
    await press('מחיקת החשבון');
    expect(await auth.currentUser()).not.toBeNull();
    await press('ביטול');
    expect(screen.queryByText('כן, למחוק לתמיד')).toBeNull();
    expect(await auth.currentUser()).not.toBeNull();
    await press('מחיקת החשבון');
    await press('כן, למחוק לתמיד');
    await waitFor(async () => {
      expect(await auth.currentUser()).toBeNull();
      expect(storage.entries.size).toBe(0);
    });
  });

  it.each(['יציאה', 'יציאה מכל המכשירים'])(
    '%s leaves no lock and nothing that was typed on the device',
    async (name) => {
      const { auth, storage } = await show({ device: phoneWithLock().device });
      expect(storage.entries.has(appLockKey(USER.id))).toBe(true);
      await press(name);
      await waitFor(async () => {
        expect(await auth.currentUser()).toBeNull();
        expect(storage.entries.size).toBe(0);
      });
    },
  );

  it('says so when signing out failed, and keeps what was typed', async () => {
    const auth = createMemoryAuthService({ signedInAs: EMAIL });
    auth.signOutEverywhere = () => Promise.reject(new AuthProblemError('offline'));
    const { storage } = await show({ auth });
    await press('יציאה מכל המכשירים');
    expect(await screen.findByText(/אין חיבור לשרת/)).toBeTruthy();
    expect(storage.entries.size).toBe(1);
  });
});
