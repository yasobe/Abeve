import { createContext, use } from 'react';

/**
 * A window is drawn above everything, also above a screen that hides the app. While this is true
 * the windows below it stay closed, and open again by themselves when it is over.
 */
const CoveredContext = createContext(false);
export const CoveredProvider = CoveredContext.Provider;
export const useCovered = () => use(CoveredContext);
