import { reportProblem, type LookChoice } from '@repo/shared';
import { fontFiles } from '@repo/ui/native';
import { loadAsync } from 'expo-font';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

interface LookFonts {
  look: LookChoice;
  /** `false` when the files could not be read, so the letters of the phone are used. */
  hasFonts: boolean;
}

/**
 * The look to draw now. A phone draws a font only after its file was read, so the last look stays
 * until then. A browser shows its own letters meanwhile and replaces them.
 */
export function useLookFonts(look: LookChoice | null): LookFonts | null {
  const [ready, setReady] = useState<LookFonts | null>(null);
  useEffect(() => {
    if (look === null) return;
    let isLast = true;
    const finish = (hasFonts: boolean) => {
      if (isLast) setReady({ look, hasFonts });
    };
    loadAsync(fontFiles[look]).then(
      () => {
        finish(true);
      },
      (error: unknown) => {
        reportProblem('Loading the fonts failed', error);
        finish(false);
      },
    );
    return () => {
      isLast = false;
    };
  }, [look]);
  if (Platform.OS === 'web' && look !== null && ready?.look !== look) {
    return { look, hasFonts: true };
  }
  return ready;
}
