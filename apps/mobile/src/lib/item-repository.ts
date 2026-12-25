import { createItemRepository } from '@repo/shared';
import { config } from './env';

export const itemRepository = createItemRepository(config);
