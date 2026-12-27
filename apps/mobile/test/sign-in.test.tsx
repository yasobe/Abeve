import {
  AuthProblemError,
  createMemoryAuthService,
  LOCAL_SIGN_IN_CODE,
  type AuthService,
  type PublicFlags,
} from '@repo/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SessionProvider, useSession } from '@/session';
import { SignInScreen } from '@/sign-in-screen';
import { fakeStorage, renderScreen } from './support';

const EMAIL = 'a@example.com';
const OFF: PublicFlags = { sign_in_google: false, sign_in_apple: false };
const flags = (on: Partial<PublicFlags> = {}) => ({
  load: () => Promise.resolve({ ...OFF, ...on }),
});
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function askForCode(auth: AuthService, storage = fakeStorage()) {
  await renderScreen(<SignInScreen auth={auth} flags={flags()} isSampleData storage={storage} />);
  await fireEvent.changeText(await screen.findByLabelText('כתובת מייל'), EMAIL);
  await press('שליחת קוד');
}

describe('sign-in', () => {
  it('signs in with the code', async () => {
    const auth = createMemoryAuthService();
    await askForCode(auth);
    expect(await screen.findByText(new RegExp(LOCAL_SIGN_IN_CODE))).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('הקוד'), LOCAL_SIGN_IN_CODE);
    await press('כניסה');
    await waitFor(async () => {
      expect((await auth.currentUser())?.email).toBe(EMAIL);
    });
  });

  it('explains a wrong code and lets the person go back', async () => {
    const auth = createMemoryAuthService();
    await askForCode(auth);
    await fireEvent.changeText(await screen.findByLabelText('הקוד'), '00000000');
    await press('כניסה');
    expect(await screen.findByText(/הקוד לא נכון/)).toBeTruthy();
    await press('כתובת אחרת');
    expect(screen.getByLabelText('כתובת מייל')).toBeTruthy();
    expect(screen.queryByText(/הקוד לא נכון/)).toBeNull();
  });

  it.each([
    ['too_many_attempts', /יותר מדי ניסיונות/],
    ['offline', /אין חיבור לשרת/],
  ] as const)('explains %s', async (problem, sentence) => {
    const auth = createMemoryAuthService();
    auth.requestCode = () => Promise.reject(new AuthProblemError(problem));
    await askForCode(auth);
    expect(await screen.findByText(sentence)).toBeTruthy();
  });

  it('still waits for the code after the app was closed to read the mail', async () => {
    const auth = createMemoryAuthService();
    const storage = fakeStorage();
    await askForCode(auth, storage);
    await screen.findByLabelText('הקוד');
    await screen.unmount();
    expect([...storage.entries.values()].join()).not.toContain(LOCAL_SIGN_IN_CODE);

    await renderScreen(
      <SignInScreen auth={auth} flags={flags()} isSampleData={false} storage={storage} />,
    );
    await fireEvent.changeText(await screen.findByLabelText('הקוד'), LOCAL_SIGN_IN_CODE);
    await press('כניסה');
    await waitFor(() => {
      expect(storage.entries.size).toBe(0);
    });
    expect((await auth.currentUser())?.email).toBe(EMAIL);
  });

  it('keeps the address when there is no internet, and asks in the language of the screen', async () => {
    const auth = createMemoryAuthService();
    const requestCode = jest
      .spyOn(auth, 'requestCode')
      .mockRejectedValueOnce(new AuthProblemError('offline'));
    const storage = fakeStorage();
    await renderScreen(
      <SignInScreen auth={auth} flags={flags()} isSampleData storage={storage} />,
      { preferences: { locale: 'en' } },
    );
    await fireEvent.changeText(await screen.findByLabelText('Email address'), EMAIL);
    await press('Send code');
    expect(await screen.findByText(/No connection/)).toBeTruthy();
    expect(screen.getByLabelText('Email address').props['value']).toBe(EMAIL);
    await press('Send code');
    expect(await screen.findByLabelText('Code')).toBeTruthy();
    expect(requestCode).toHaveBeenLastCalledWith(EMAIL, 'en');
  });

  it('does not send a code to something that is not an address', async () => {
    const auth = createMemoryAuthService();
    const requestCode = jest.spyOn(auth, 'requestCode');
    await renderScreen(
      <SignInScreen auth={auth} flags={flags()} isSampleData={false} storage={fakeStorage()} />,
    );
    await fireEvent.changeText(await screen.findByLabelText('כתובת מייל'), 'nobody');
    await press('שליחת קוד');
    expect(screen.getByText('כתובת המייל לא תקינה.')).toBeTruthy();
    expect(requestCode).not.toHaveBeenCalled();
  });

  it('shows Google and Apple only when their switch is on', async () => {
    const auth = createMemoryAuthService();
    const signInWith = jest.spyOn(auth, 'signInWith').mockResolvedValue();
    const { unmount } = await renderScreen(
      <SignInScreen auth={auth} flags={flags()} isSampleData={false} storage={fakeStorage()} />,
    );
    await screen.findByLabelText('כתובת מייל');
    expect(screen.queryByText(/Google|Apple/)).toBeNull();
    await unmount();
    await renderScreen(
      <SignInScreen
        auth={auth}
        flags={flags({ sign_in_google: true })}
        isSampleData={false}
        storage={fakeStorage()}
      />,
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'כניסה עם Google' }));
    expect(signInWith).toHaveBeenCalledWith('google');
    expect(screen.queryByText(/Apple/)).toBeNull();
  });
});

describe('session', () => {
  function Who() {
    const session = useSession();
    return (
      <Text>{session.status === 'loading' ? 'loading' : (session.user?.email ?? 'nobody')}</Text>
    );
  }

  it('follows the person in and out, and checks again when the app comes back', async () => {
    const auth = createMemoryAuthService({ signedInAs: EMAIL });
    const checkSession = jest.spyOn(auth, 'checkSession');
    const setActive = jest.fn();
    const register = jest.fn<Promise<'on'>, [{ ask: boolean }]>().mockResolvedValue('on');
    const onGuest = jest.fn();
    let comeBack: (isActive: boolean) => void = () => undefined;
    await render(
      <SessionProvider
        auth={auth}
        onAppActive={(run) => {
          comeBack = run;
          return () => undefined;
        }}
        notifications={{ register }}
        onGuest={onGuest}
        onUser={() => Promise.resolve()}
        setActive={setActive}
      >
        <Who />
      </SessionProvider>,
    );
    expect(await screen.findByText(EMAIL)).toBeTruthy();
    comeBack(false);
    expect(checkSession).toHaveBeenCalledTimes(1);
    comeBack(true);
    expect(checkSession).toHaveBeenCalledTimes(2);
    expect(setActive.mock.calls).toEqual([[false], [true]]);
    expect(onGuest).not.toHaveBeenCalled();
    await auth.signOut();
    expect(await screen.findByText('nobody')).toBeTruthy();
    expect(onGuest).toHaveBeenCalled();
    // Once for this sign-in, and without asking a question.
    expect(register.mock.calls).toEqual([[{ ask: false }]]);
  });

  describe('when an old session has to be renewed', () => {
    const REMEMBERED = { id: 'user-1', email: EMAIL };
    async function open(currentUser: AuthService['currentUser']) {
      const auth = createMemoryAuthService();
      const onGuest = jest.fn();
      const onUser = jest.fn<Promise<void>, [string]>().mockResolvedValue();
      await render(
        <SessionProvider
          auth={{ ...auth, currentUser, rememberedUser: () => Promise.resolve(REMEMBERED) }}
          notifications={null}
          onAppActive={() => () => undefined}
          onGuest={onGuest}
          onUser={onUser}
          setActive={jest.fn()}
        >
          <Who />
        </SessionProvider>,
      );
      return { onGuest, onUser };
    }

    it('opens at once for the person whose session it is', async () => {
      const { onGuest, onUser } = await open(() => new Promise(() => undefined));
      expect(await screen.findByText(EMAIL)).toBeTruthy();
      expect(onUser).toHaveBeenCalledWith('user-1');
      expect(onGuest).not.toHaveBeenCalled();
    });

    it('stays open without internet', async () => {
      const { onGuest } = await open(() => Promise.reject(new AuthProblemError('offline')));
      expect(await screen.findByText(EMAIL)).toBeTruthy();
      expect(onGuest).not.toHaveBeenCalled();
    });

    it('closes when the server refuses', async () => {
      const { onGuest } = await open(() => Promise.resolve(null));
      expect(await screen.findByText('nobody')).toBeTruthy();
      expect(onGuest).toHaveBeenCalled();
    });
  });
});
