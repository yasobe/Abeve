import { createServices } from '@repo/shared';
import { config } from './env';
import { platform } from './platform';
import { storage } from './storage';
import { createUsageConsent } from './usage-consent';

export const services = createServices(config, platform);
export const usageConsent = createUsageConsent(services.settings, storage);
