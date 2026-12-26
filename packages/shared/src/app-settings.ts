/**
 * Settings that every phone follows. The same rules are in the database, in the constraint
 * app_settings_known_format, so a mistake or a stolen admin account cannot send people to another site.
 */
export const isVersion = (value: string): boolean => /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value);

const STORES = {
  ios: /^https:\/\/apps\.apple\.com\/[\w/.?=&%-]+$/,
  android: /^https:\/\/play\.google\.com\/store\/apps\/[\w/.?=&%-]+$/,
};
export const isStoreUrl = (store: keyof typeof STORES, value: string): boolean =>
  STORES[store].test(value);

const RULES: Record<string, (value: string) => boolean> = {
  // Empty means no minimum, and that the app is not in this store.
  minimum_app_version: (value) => value === '' || isVersion(value),
  app_store_url: (value) => value === '' || isStoreUrl('ios', value),
  play_store_url: (value) => value === '' || isStoreUrl('android', value),
};

/** Whether this setting may have this value. A setting without a rule of its own accepts everything. */
export function fitsSetting(key: string, value: unknown): boolean {
  const rule = Object.hasOwn(RULES, key) ? RULES[key] : undefined;
  return rule === undefined || (typeof value === 'string' && rule(value));
}
