import { createServices, reportProblem } from '@repo/shared';
import { focusManager } from '@tanstack/react-query';
import { config } from './env';
import { createKeptData } from './kept-data';
import { platform } from './platform';
import { forgetDraftsOfGuests, storage } from './storage';
import { createUsageConsent } from './usage-consent';

export const services = createServices(config, platform);
export const usageConsent = createUsageConsent(services.settings, storage);

export const keptData = createKeptData(storage);

/** Someone who comes back to the app sees new data, and the session is renewed only while the app is used. */
export const setActive = (isActive: boolean): void => {
  services.setActive(isActive);
  focusManager.setFocused(isActive);
};

/** Nobody is signed in: nothing of the last person stays in the memory or on the device. */
export const forgetPerson = (): void => {
  keptData.clear().catch((error: unknown) => {
    reportProblem('Deleting kept data failed', error);
  });
  forgetDraftsOfGuests();
};
