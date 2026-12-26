import type { ConfigContext, ExpoConfig } from 'expo/config';

// Each environment is a separate app on the phone, so a test build never replaces the real one.
const VARIANTS = {
  development: { name: ' (dev)', id: '.dev' },
  demo: { name: ' (demo)', id: '.demo' },
  staging: { name: ' (staging)', id: '.staging' },
  production: { name: '', id: '' },
};

// Placeholder. Stores refuse com.example, so it must be replaced before the first release.
const APP_ID = 'com.example.foundation';

// scripts/check-env.mjs rejects unknown values before a build. Here they are never treated as production.
const appEnv = process.env['EXPO_PUBLIC_APP_ENV'] ?? '';
const variant =
  appEnv in VARIANTS ? VARIANTS[appEnv as keyof typeof VARIANTS] : VARIANTS.development;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `${config.name ?? ''}${variant.name}`,
  slug: config.slug ?? '',
  ios: { ...config.ios, bundleIdentifier: APP_ID + variant.id },
  android: { ...config.android, package: APP_ID + variant.id },
});
