import { createMemoryUserSettings, startTelemetry } from '@repo/shared';
import { waitFor } from '@testing-library/react-native';
import { createUsageConsent, usageRefusalKey } from '@/lib/usage-consent';
import { useUsage } from '@/use-usage';
import { fakeStorage, renderScreen } from './support';

const send = jest.fn<Promise<Response>, [string, RequestInit]>();
const forget = jest.fn(() => Promise.resolve());
const onAppActive = () => () => undefined;

beforeEach(() => {
  send.mockReset().mockResolvedValue({ ok: true } as Response);
  forget.mockClear();
  startTelemetry({
    appEnv: 'production',
    area: 'app',
    config: { sentry: null, posthogKey: 'phc_example' },
    loadSwitches: () => Promise.resolve({ problems: false, usage: true }),
    newId: () => 'id',
    deviceId: { get: () => Promise.resolve('device'), forget },
    send: send as unknown as typeof fetch,
  });
});

const screens = () =>
  send.mock.calls.map(
    ([, { body }]) =>
      (JSON.parse(body as string) as { properties: { screen: string } }).properties.screen,
  );

async function open(isAgreed: boolean) {
  const settings = createMemoryUserSettings();
  await settings.update({ usageConsent: isAgreed });
  const consent = createUsageConsent(settings, fakeStorage());
  function Screen({ userId, path }: { userId: string | null; path: string }) {
    useUsage(consent, onAppActive, userId, path);
    return null;
  }
  return { ...(await renderScreen(<Screen path="/" userId="a" />)), Screen };
}

it('counts the first screen too, when the person agreed', async () => {
  await open(true);
  await waitFor(() => {
    expect(screens()).toEqual(['/']);
  });
});

it('counts nothing when the person did not agree', async () => {
  await open(false);
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(send).not.toHaveBeenCalled();
});

it('forgets the device when the person leaves', async () => {
  const { unmount } = await open(true);
  await waitFor(() => {
    expect(screens()).toHaveLength(1);
  });
  expect(forget).not.toHaveBeenCalled();
  await unmount();
  await waitFor(() => {
    expect(forget).toHaveBeenCalledTimes(1);
  });
});

it('keeps a refusal that could not be saved, and saves it when the internet is back', async () => {
  const settings = createMemoryUserSettings();
  await settings.update({ usageConsent: true });
  const update = jest.spyOn(settings, 'update').mockRejectedValue(new Error('offline'));
  const apply = jest.fn();
  const device = fakeStorage();
  const consent = createUsageConsent(settings, device, apply);
  await expect(consent.change('a', false)).rejects.toThrow('offline');
  // Still offline. The old "yes" of the account must not start the measuring again.
  await expect(consent.read('a')).rejects.toThrow('offline');
  // The app was closed, and opened again without internet.
  const opened = createUsageConsent(settings, device, apply);
  await expect(opened.read('a')).rejects.toThrow('offline');
  update.mockRestore();
  await opened.read('a');
  expect(apply.mock.calls).toEqual([[false], [false]]);
  expect((await settings.get()).usageConsent).toBe(false);
  expect(device.entries.size).toBe(0);
});

it('keeps the refusal of one person apart from the decision of another', async () => {
  const device = fakeStorage({ [usageRefusalKey('a')]: 'yes' });
  const settings = createMemoryUserSettings();
  await settings.update({ usageConsent: true });
  const apply = jest.fn();
  await createUsageConsent(settings, device, apply).read('b');
  expect(apply.mock.calls).toEqual([[true]]);
  expect(device.entries.size).toBe(1);
});

it('measures nothing when the device cannot say if there is a refusal', async () => {
  const settings = createMemoryUserSettings();
  await settings.update({ usageConsent: true });
  const apply = jest.fn();
  const device = { ...fakeStorage(), getItem: () => Promise.reject(new Error('locked')) };
  await expect(createUsageConsent(settings, device, apply).read('a')).rejects.toThrow('locked');
  expect(apply).not.toHaveBeenCalled();
});

it('forgets the refusal after a new yes', async () => {
  const device = fakeStorage({ [usageRefusalKey('a')]: 'yes' });
  const settings = createMemoryUserSettings();
  const apply = jest.fn();
  await createUsageConsent(settings, device, apply).change('a', true);
  expect(apply.mock.calls).toEqual([[true]]);
  expect(device.entries.size).toBe(0);
});
