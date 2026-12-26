import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { updaterFor } from '@/lib/platform.native';

jest.mock('expo-linking', () => ({ createURL: () => '', openURL: jest.fn() }));

const urls = { ios: 'https://apps.apple.com/app/id1', android: 'https://play.google.com/store/a' };

it.each(['ios', 'android'] as const)('opens the store of this phone: %s', async (os) => {
  jest.replaceProperty(Platform, 'OS', os);
  await updaterFor(urls)?.();
  expect(Linking.openURL).toHaveBeenLastCalledWith(urls[os]);
  expect(updaterFor({ ...urls, [os]: '' })).toBeNull();
});
