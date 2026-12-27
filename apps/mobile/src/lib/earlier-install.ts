import { reportProblem } from '@repo/shared';
import type { TextStorage } from './chunked-storage';

/** Something that the phone deletes together with the app, unlike the secure storage of an iPhone. */
export interface InstallMark {
  exists: () => boolean;
  create: () => void;
}

/**
 * An iPhone keeps the secure storage after the app was deleted. Whoever installs it again would be signed
 * in without a code, and see what was kept. So the first start after an installation deletes both.
 * The lock and a draft stay: they belong to one account, and only its owner meets them again.
 */
export async function forgetEarlierInstall(
  mark: InstallMark,
  storage: TextStorage,
  keys: readonly string[],
): Promise<void> {
  try {
    if (mark.exists()) return;
    // Each one alone, so that one failure does not leave the others.
    const results = await Promise.allSettled(keys.map((key) => storage.removeItem(key)));
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) throw failed.reason;
    // Last, so a start that stopped in the middle does it again.
    mark.create();
    // Without it everyone is signed out at every start, and the phone does not always say so.
    if (!mark.exists()) throw new Error('The mark of the installation was not created');
  } catch (error) {
    reportProblem('Deleting what an earlier installation left failed', error);
  }
}
