import { createServices } from '@repo/shared';
import { config } from './env';
import { platform } from './platform';

export const services = createServices(config, platform);
