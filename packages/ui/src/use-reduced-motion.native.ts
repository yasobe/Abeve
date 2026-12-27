import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** What the person asked in the settings of the phone. */
export function useReducedMotion(): boolean {
  // Until the phone answers, and when it cannot, nothing moves.
  const [isReduced, setIsReduced] = useState(true);
  useEffect(() => {
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduced);
    AccessibilityInfo.isReduceMotionEnabled().then(setIsReduced, () => undefined);
    return () => {
      listener.remove();
    };
  }, []);
  return isReduced;
}
