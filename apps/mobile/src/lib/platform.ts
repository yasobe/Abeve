import { directionOf, type Locale, type Platform, type ThemeChoice } from '@repo/shared';
import Constants from 'expo-constants';

/** The app in a browser. platform.native.ts is the phone. */
export const platform: Platform = {
  returnsToPage: true,
  returnTo: typeof window === 'undefined' ? '' : `${window.location.origin}/sign-in`,
  // The page leaves for Google or Apple. When it opens again, the session is read from its address.
  openSignInPage: (url) => {
    window.location.assign(url);
    return Promise.resolve(null);
  },
};

export function saveTextFile(name: string, text: string): Promise<void> {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
  return Promise.resolve();
}

/** Calls the function every time the person comes back to the app. Returns a function that stops it. */
export function onAppActive(run: (isActive: boolean) => void): () => void {
  const listener = () => {
    run(document.visibilityState === 'visible');
  };
  document.addEventListener('visibilitychange', listener);
  return () => {
    document.removeEventListener('visibilitychange', listener);
  };
}

/** Reports the connection now, and every time it changes. Returns a function that stops it. */
export function onConnectionChange(run: (isOnline: boolean) => void): () => void {
  const report = () => {
    run(navigator.onLine);
  };
  report();
  window.addEventListener('online', report);
  window.addEventListener('offline', report);
  return () => {
    window.removeEventListener('online', report);
    window.removeEventListener('offline', report);
  };
}

export function applyLocale(locale: Locale): void {
  document.documentElement.lang = locale;
  document.documentElement.dir = directionOf(locale);
}

export function applyTheme(choice: ThemeChoice, background: string): void {
  // Scroll bars and what the browser fills in by itself follow the choice as well.
  document.documentElement.style.colorScheme = choice === 'system' ? 'light dark' : choice;
  document.body.style.backgroundColor = background;
}

/** Errors that no screen caught. */
export function onUncaughtError(run: (error: unknown) => void): void {
  // The pages are also drawn once while building, without a browser.
  if (typeof window === 'undefined') return;
  window.addEventListener('error', ({ error }) => {
    run(error);
  });
  window.addEventListener('unhandledrejection', ({ reason }) => {
    run(reason);
  });
}

/** Not a version when it is missing, and then the app is never too old. */
export const appVersion = Constants.expoConfig?.version ?? '';

/** A browser gets the new version by loading the page again. */
export const updaterFor = () => (): Promise<void> => {
  window.location.reload();
  return Promise.resolve();
};
