import { z } from 'zod';
import { en } from './en';
import { he } from './he';

export const LOCALES = ['he', 'en'] as const;
export const localeSchema = z.enum(LOCALES);
export type Locale = z.infer<typeof localeSchema>;
export const DEFAULT_LOCALE: Locale = 'he';

/** Each language in its own words, so a person who cannot read the screen still finds it. */
export const LOCALE_NAMES: Record<Locale, string> = { he: 'עברית', en: 'English' };

export const directionOf = (locale: Locale): 'rtl' | 'ltr' => (locale === 'he' ? 'rtl' : 'ltr');

export const messages: Record<Locale, Record<MessageKey, string>> = { he, en };
export type MessageKey = keyof typeof he;

type Names<Text> = Text extends `${string}{${infer Name}}${infer Rest}`
  ? Name | Names<Rest>
  : never;
/** The values a text needs, read from the text itself: `{email}` asks for `email`. */
export type MessageValues<Key extends MessageKey> = [Names<(typeof he)[Key]>] extends [never]
  ? []
  : [values: Record<Names<(typeof he)[Key]>, string | number>];

/** Texts that need no values. A screen can keep the name of one, and translate it when it is shown. */
export type PlainMessageKey = {
  [Key in MessageKey]: MessageValues<Key> extends [] ? Key : never;
}[MessageKey];

export type Translate = <Key extends MessageKey>(key: Key, ...values: MessageValues<Key>) => string;

// Invisible marks around a value, so an English address does not scramble the Hebrew around it.
const isolate = (value: string | number) => `\u2068${value}\u2069`;

export function createTranslate(locale: Locale): Translate {
  return (key, ...[values]) => {
    const known: Record<string, string | number> = values ?? {};
    return messages[locale][key].replace(/\{(\w+)\}/g, (whole, name: string) => {
      const value = known[name];
      return value === undefined ? whole : isolate(value);
    });
  };
}

/** The same day everywhere, whatever the clock of the phone or the server says. */
export function formatDate(locale: Locale, iso: string): string {
  const format = new Intl.DateTimeFormat(locale === 'he' ? 'he-IL' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });
  return format.format(new Date(iso));
}

/** With the hour. In UTC, and it says so, because the log is filtered by days in UTC. */
export function formatTime(locale: Locale, iso: string): string {
  const format = new Intl.DateTimeFormat(locale === 'he' ? 'he-IL' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  });
  return `${format.format(new Date(iso))} UTC`;
}
