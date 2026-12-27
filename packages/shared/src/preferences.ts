import { z } from 'zod';
import { localeSchema, type Locale } from './i18n';

export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemeChoice = (typeof THEMES)[number];

/** What everything looks like: fonts, colors and shapes. The values are in packages/ui/src/tokens.ts. */
export const LOOKS = ['precise', 'bold', 'friendly'] as const;
export type LookChoice = (typeof LOOKS)[number];
export const DEFAULT_LOOK: LookChoice = 'precise';
export const lookSchema = z.enum(LOOKS).catch(DEFAULT_LOOK);

/** What one device remembers, also before anyone signed in. A value that cannot be read is replaced alone. */
export const preferencesSchema = z.object({
  /** `null` until someone chose a language on this device. */
  locale: localeSchema.nullable().catch(null),
  /** The language of the last account here. Kept apart, so it never changes the next account. */
  accountLocale: localeSchema.nullable().catch(null),
  theme: z.enum(THEMES).catch('system'),
  look: lookSchema,
  welcomeSeen: z.boolean().catch(false),
});
export type Preferences = z.infer<typeof preferencesSchema>;

export function parsePreferences(stored: string | null): Preferences {
  let value: unknown = {};
  try {
    // Stryker disable next-line StringLiteral: a text that is not JSON leaves the same empty value
    value = JSON.parse(stored ?? '{}');
  } catch {
    // Damaged storage must never keep someone out of the app.
  }
  return preferencesSchema.catch(preferencesSchema.parse({})).parse(value);
}

/** The language of this device wins. A device where nobody chose takes the one of the account. */
export function matchLocales(
  device: Locale | null,
  account: Locale,
): { device: Locale; account: Locale } {
  return device === null ? { device: account, account } : { device, account: device };
}
