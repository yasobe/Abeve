import type { Platform } from '@repo/shared';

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
