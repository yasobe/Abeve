import type { setPageTitle as inBrowser } from './page-title';

/** Only a browser shows a title outside the page, so there is nothing to do on a phone. */
export const setPageTitle: typeof inBrowser = () => undefined;
