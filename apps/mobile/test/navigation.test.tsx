import { LOCAL_SIGN_IN_CODE } from '@repo/shared';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { storage } from '@/lib/storage';
import { preferences } from '@/lib/preferences-store';
import { services } from '@/lib/services';

// The real screens and the real layout, with sample data. Only the phone itself is replaced.
jest.mock('@/lib/storage', () => {
  const { fakeStorage } = jest.requireActual<typeof import('./support')>('./support');
  return { storage: fakeStorage() };
});
jest.mock('@/lib/env', () => ({
  config: { appEnv: 'development', supabase: null },
  telemetryConfig: { sentry: null, posthogKey: null },
}));
jest.mock('@/lib/platform', () => ({
  platform: { returnsToPage: false, returnTo: '', openSignInPage: () => Promise.resolve(null) },
  applyLocale: jest.fn(),
  applyTheme: jest.fn(),
  onAppActive: () => () => undefined,
  onConnectionChange: () => () => undefined,
  onUncaughtError: jest.fn(),
  saveTextFile: jest.fn(),
}));

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const openAt = async (initialUrl: string) => {
  const view = await renderRouter('./src/app', { initialUrl });
  await waitFor(() => {
    expect(screen.queryByLabelText('טוען')).toBeNull();
  });
  return view;
};
async function signIn() {
  await fireEvent.changeText(await screen.findByLabelText('כתובת מייל'), 'b@example.com');
  await press('שליחת קוד');
  await fireEvent.changeText(await screen.findByLabelText('הקוד'), LOCAL_SIGN_IN_CODE);
  await press('כניסה');
}

beforeEach(async () => {
  await storage.removeItem('draft-sign-in');
  preferences.set({ welcomeSeen: true, locale: null, accountLocale: null });
});

describe('a guest', () => {
  beforeEach(() => services.auth.signOut());

  it.each([
    ['/settings', 'הגדרות'],
    ['/items/new', 'פריט חדש'],
    ['/', 'פריטים'],
  ])('who opens %s signs in first, and then arrives there', async (path, title) => {
    const view = await openAt(path);
    expect(await screen.findByRole('heading', { name: 'כניסה' })).toBeTruthy();
    expect(view.getPathname()).toBe('/sign-in');
    expect(screen.queryByRole('tab')).toBeNull();
    await signIn();
    expect(await screen.findByRole('heading', { name: title })).toBeTruthy();
    expect(view.getPathname()).toBe(path);
  });

  it('sees the introduction first, and still arrives at the screen of the link', async () => {
    preferences.set({ welcomeSeen: false });
    const view = await openAt('/settings');
    expect(await screen.findByRole('heading', { name: 'ברוכים הבאים' })).toBeTruthy();
    await press('דילוג');
    await signIn();
    await waitFor(() => {
      expect(view.getPathname()).toBe('/settings');
    });
  });

  it('is never sent outside the app by the address', async () => {
    const view = await openAt('/sign-in?next=https%3A%2F%2Fexample.com');
    await signIn();
    await waitFor(() => {
      expect(view.getPathname()).toBe('/');
    });
  });
});

describe('a signed-in person', () => {
  beforeEach(async () => {
    await services.auth.requestCode('a@example.com', 'he');
    await services.auth.verifyCode('a@example.com', LOCAL_SIGN_IN_CODE);
  });

  it('has the same navigation on every main screen', async () => {
    const view = await openAt('/');
    expect(await screen.findByRole('tab', { name: 'פריטים' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'הגדרות' }));
    await waitFor(() => {
      expect(view.getPathname()).toBe('/settings');
    });
    expect(screen.getByRole('tab', { name: 'הגדרות' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'פריטים' })).not.toBeSelected();
  });

  it('does not see sign-in or the introduction again', async () => {
    const view = await openAt('/sign-in');
    await waitFor(() => {
      expect(view.getPathname()).toBe('/');
    });
    await view.unmount();
    const again = await openAt('/welcome');
    await waitFor(() => {
      expect(again.getPathname()).toBe('/');
    });
  });

  it('who signs out leaves no address behind for the next person', async () => {
    const view = await openAt('/settings');
    await screen.findByRole('heading', { name: 'הגדרות' });
    await press('יציאה');
    expect(await screen.findByLabelText('כתובת מייל')).toBeTruthy();
    expect(view.getPathnameWithParams()).toBe('/sign-in');
  });

  it('sees a page in the right language when the address is wrong', async () => {
    await openAt('/nothing-here');
    expect(await screen.findByRole('heading', { name: 'הדף לא נמצא' })).toBeTruthy();
    await press('לדף הראשי');
    expect(await screen.findByRole('heading', { name: 'פריטים' })).toBeTruthy();
  });
});

it('the introduction goes step by step, says it is temporary, and changes language', async () => {
  preferences.set({ welcomeSeen: false });
  await openAt('/');
  expect(await screen.findByText(/טקסט זמני/)).toBeTruthy();
  await press('English');
  await press('Next');
  await press('Next');
  expect(screen.getByRole('heading', { name: 'Ready to start' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  await press('Start');
  expect(preferences.get()?.welcomeSeen).toBe(true);
});
