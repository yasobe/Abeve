import { ITEM_DRAFTS } from './chunked-storage';

/**
 * Someone signed this browser out from another device, and did not come back to press "sign out" here.
 * Others may use this browser, so what was typed and not saved is removed.
 */
export function removeGuestDrafts(browser: Storage): void {
  const keys = Object.keys(browser);
  // Without internet a session cannot be renewed, and then nobody seems to be signed in. It is still here.
  if (keys.some((key) => key.endsWith('-auth-token'))) return;
  for (const key of keys) if (key.startsWith(ITEM_DRAFTS)) browser.removeItem(key);
}
