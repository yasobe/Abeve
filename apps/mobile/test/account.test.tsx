import {
  AuthProblemError,
  createMemoryAuthService,
  LOCAL_SIGN_IN_CODE,
  type AuthService,
  type NotificationService,
  type PublicFlags,
} from '@repo/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AccountScreen } from '@/account-screen';
import { SessionProvider, useSession } from '@/session';
import { SignInScreen } from '@/sign-in-screen';

const EMAIL = 'a@example.com';
const OFF: PublicFlags = { sign_in_google: false, sign_in_apple: false };
const flags = (on: Partial<PublicFlags> = {}) => ({
  load: () => Promise.resolve({ ...OFF, ...on }),
});
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function askForCode(auth: AuthService) {
  await render(<SignInScreen auth={auth} flags={flags()} isSampleData />);
  await fireEvent.changeText(screen.getByLabelText('כתובת מייל'), EMAIL);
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

  it('does not send a code to something that is not an address', async () => {
    const auth = createMemoryAuthService();
    const requestCode = jest.spyOn(auth, 'requestCode');
    await render(<SignInScreen auth={auth} flags={flags()} isSampleData={false} />);
    await fireEvent.changeText(screen.getByLabelText('כתובת מייל'), 'nobody');
    await press('שליחת קוד');
    expect(screen.getByText('כתובת המייל לא תקינה.')).toBeTruthy();
    expect(requestCode).not.toHaveBeenCalled();
  });

  it('shows Google and Apple only when their switch is on', async () => {
    const auth = createMemoryAuthService();
    const signInWith = jest.spyOn(auth, 'signInWith').mockResolvedValue();
    const { unmount } = await render(
      <SignInScreen auth={auth} flags={flags()} isSampleData={false} />,
    );
    expect(screen.queryByText(/Google|Apple/)).toBeNull();
    await unmount();
    await render(
      <SignInScreen auth={auth} flags={flags({ sign_in_google: true })} isSampleData={false} />,
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'כניסה עם Google' }));
    expect(signInWith).toHaveBeenCalledWith('google');
    expect(screen.queryByText(/Apple/)).toBeNull();
  });
});

describe('account', () => {
  const show = async (auth: AuthService, notifications: NotificationService | null = null) => {
    const saveTextFile = jest.fn<Promise<void>, [string, string]>().mockResolvedValue();
    await render(
      <AccountScreen
        auth={auth}
        email={EMAIL}
        notifications={notifications}
        onBack={jest.fn()}
        saveTextFile={saveTextFile}
      />,
    );
    return saveTextFile;
  };

  it('exports the data to a file', async () => {
    const saveTextFile = await show(createMemoryAuthService({ signedInAs: EMAIL }));
    await press('הורדת המידע שלי');
    await waitFor(() => {
      expect(saveTextFile).toHaveBeenCalledWith('my-data.json', expect.stringContaining(EMAIL));
    });
  });

  it('deletes only after a second question', async () => {
    const auth = createMemoryAuthService({ signedInAs: EMAIL });
    await show(auth);
    await press('מחיקת החשבון');
    expect(await auth.currentUser()).not.toBeNull();
    await press('ביטול');
    await press('מחיקת החשבון');
    await press('כן, למחוק לתמיד');
    await waitFor(async () => {
      expect(await auth.currentUser()).toBeNull();
    });
  });

  it.each([
    ['on', /ההתראות פועלות/],
    ['blocked', /ההתראות חסומות/],
    ['unavailable', /עוד לא מחוברות/],
  ] as const)('asks to turn notifications on, and says they are %s', async (status, sentence) => {
    const register = jest
      .fn<Promise<typeof status>, [{ ask: boolean }]>()
      .mockResolvedValue(status);
    await show(createMemoryAuthService({ signedInAs: EMAIL }), { register });
    await press('הפעלת התראות');
    expect(await screen.findByText(sentence)).toBeTruthy();
    expect(register).toHaveBeenCalledWith({ ask: true });
  });

  it('does not offer notifications where they do not exist', async () => {
    await show(createMemoryAuthService({ signedInAs: EMAIL }));
    expect(screen.queryByText('הפעלת התראות')).toBeNull();
  });

  it('says so when signing out failed', async () => {
    const auth = createMemoryAuthService({ signedInAs: EMAIL });
    auth.signOutEverywhere = () => Promise.reject(new AuthProblemError('offline'));
    await show(auth);
    await press('יציאה מכל המכשירים');
    expect(await screen.findByText(/אין חיבור לשרת/)).toBeTruthy();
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
    let comeBack: (isActive: boolean) => void = () => undefined;
    await render(
      <SessionProvider
        auth={auth}
        onAppActive={(run) => {
          comeBack = run;
          return () => undefined;
        }}
        notifications={{ register }}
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
    await auth.signOut();
    expect(await screen.findByText('nobody')).toBeTruthy();
    // Once for this sign-in, and without asking a question.
    expect(register.mock.calls).toEqual([[{ ask: false }]]);
  });
});
