import { z } from 'zod';

export type Locale = 'he' | 'en';

interface Content {
  subject: string;
  lines: string[];
}
interface Template {
  /** Security notices are sent even to people who turned mail off. */
  isEssential: boolean;
  write: Record<Locale, (params: unknown) => Content>;
}

/** Checks the values once for both languages. */
function template<Schema extends z.ZodType>(
  isEssential: boolean,
  schema: Schema,
  write: Record<Locale, (params: z.infer<Schema>) => Content>,
): Template {
  return {
    isEssential,
    write: {
      he: (params) => write.he(schema.parse(params)),
      en: (params) => write.en(schema.parse(params)),
    },
  };
}

const TEMPLATES = {
  welcome: template(false, z.object({ name: z.string().max(80).optional() }), {
    he: ({ name }) => ({
      subject: 'ברוכים הבאים',
      lines: [name === undefined ? 'שלום,' : `שלום ${name},`, 'החשבון שלך מוכן.'],
    }),
    en: ({ name }) => ({
      subject: 'Welcome',
      lines: [name === undefined ? 'Hello,' : `Hello ${name},`, 'Your account is ready.'],
    }),
  }),
  admin_granted: template(true, z.object({}), {
    he: () => ({
      subject: 'קיבלת הרשאת מנהל',
      lines: ['החשבון שלך הוא עכשיו חשבון מנהל.', 'אם לא ציפית לזה, כדאי לדווח מיד לבעל המערכת.'],
    }),
    en: () => ({
      subject: 'You are now an admin',
      lines: [
        'Your account now has admin rights.',
        'If you did not expect this, tell the owner of the system right away.',
      ],
    }),
  }),
} satisfies Record<string, Template>;

export const emailTemplateSchema = z.enum(['welcome', 'admin_granted']);
export type EmailTemplate = z.infer<typeof emailTemplateSchema>;

export const isEssential = (name: EmailTemplate) => TEMPLATES[name].isEssential;

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function renderEmail(name: EmailTemplate, locale: Locale, params: unknown): RenderedEmail {
  const { subject, lines } = TEMPLATES[name].write[locale](params);
  const paragraphs = lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  return {
    // A line break here could add a header to the mail.
    subject: subject.replace(/\s+/g, ' '),
    html: `<!doctype html><html lang="${locale}" dir="${locale === 'he' ? 'rtl' : 'ltr'}"><body style="font-family: sans-serif; font-size: 16px; line-height: 1.5">${paragraphs}</body></html>`,
    text: lines.join('\n\n'),
  };
}
