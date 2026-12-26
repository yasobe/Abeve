import type { PlainMessageKey } from './i18n';

/**
 * DRAFTS. Written from what the system really stores, and not checked by a lawyer. The app and the website
 * show the same text. What is kept in each table is in docs/store-privacy.md, and a test fails when a table
 * is missing there. Change both together.
 */
interface LegalPage {
  title: PlainMessageKey;
  sections: readonly { title: PlainMessageKey; texts: readonly PlainMessageKey[] }[];
}

export const LEGAL_PAGES = {
  privacy: {
    title: 'privacy.title',
    sections: [
      { title: 'privacy.who.title', texts: ['privacy.who.text'] },
      {
        title: 'privacy.what.title',
        texts: [
          'privacy.what.account',
          'privacy.what.profile',
          'privacy.what.content',
          'privacy.what.sessions',
          'privacy.what.devices',
          'privacy.what.log',
          'privacy.what.work',
        ],
      },
      { title: 'privacy.usage.title', texts: ['privacy.usage.text', 'privacy.usage.problems'] },
      { title: 'privacy.device.title', texts: ['privacy.device.text'] },
      { title: 'privacy.not.title', texts: ['privacy.not.text'] },
      { title: 'privacy.share.title', texts: ['privacy.share.text', 'privacy.share.admin'] },
      { title: 'privacy.keep.title', texts: ['privacy.keep.text', 'privacy.keep.backup'] },
      { title: 'privacy.rights.title', texts: ['privacy.rights.text'] },
      { title: 'legal.contact.title', texts: ['legal.contact.text'] },
    ],
  },
  terms: {
    title: 'terms.title',
    sections: [
      { title: 'terms.service.title', texts: ['terms.service.text'] },
      { title: 'terms.account.title', texts: ['terms.account.text'] },
      { title: 'terms.content.title', texts: ['terms.content.text', 'terms.content.limits'] },
      { title: 'terms.forbidden.title', texts: ['terms.forbidden.text'] },
      { title: 'terms.block.title', texts: ['terms.block.text'] },
      { title: 'terms.changes.title', texts: ['terms.changes.text'] },
      { title: 'terms.law.title', texts: ['terms.law.text'] },
      { title: 'legal.contact.title', texts: ['legal.contact.text'] },
    ],
  },
  deleteAccount: {
    title: 'deletion.title',
    sections: [
      { title: 'deletion.app.title', texts: ['deletion.app.text'] },
      { title: 'deletion.noApp.title', texts: ['deletion.noApp.text', 'legal.contact.text'] },
      { title: 'deletion.gone.title', texts: ['deletion.gone.text'] },
      { title: 'deletion.stays.title', texts: ['deletion.stays.text', 'privacy.keep.backup'] },
      { title: 'deletion.part.title', texts: ['deletion.part.text'] },
    ],
  },
} as const satisfies Record<string, LegalPage>;
export type LegalPageName = keyof typeof LEGAL_PAGES;
