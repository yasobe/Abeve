import type { SupabaseClient } from '@supabase/supabase-js';
import { expect, it, vi } from 'vitest';
import type { Database } from './database.types';
import { createNotificationService, type PushAccess } from './notifications';

function setUp(access: PushAccess, error: Error | null = null) {
  const rpc = vi.fn(() => Promise.resolve({ error }));
  const getAccess = vi.fn(() => Promise.resolve(access));
  const service = createNotificationService({ rpc } as unknown as SupabaseClient<Database>, {
    os: 'ios',
    getAccess,
    getInstallationId: () => Promise.resolve('phone-1'),
  });
  return { rpc, getAccess, service };
}

it('tells the server where to send, once the person agreed', async () => {
  const { rpc, getAccess, service } = setUp({ status: 'on', token: 'ExponentPushToken[a]' });
  expect(await service.register({ ask: true })).toBe('on');
  expect(getAccess).toHaveBeenCalledWith({ ask: true });
  expect(rpc).toHaveBeenCalledWith('register_device', {
    device_installation_id: 'phone-1',
    device_platform: 'ios',
    device_push_token: 'ExponentPushToken[a]',
  });
});

it.each(['blocked', 'unavailable'] as const)('sends nothing when they are %s', async (status) => {
  const { rpc, service } = setUp({ status });
  expect(await service.register({ ask: false })).toBe(status);
  expect(rpc).not.toHaveBeenCalled();
});

it('fails when the server refuses', async () => {
  const { service } = setUp({ status: 'on', token: 'x' }, new Error('refused'));
  await expect(service.register({ ask: false })).rejects.toThrow('Could not register');
});
