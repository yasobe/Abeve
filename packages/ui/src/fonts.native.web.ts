import AssistantRegularHebrew from '../fonts/assistant-hebrew-400-normal.woff2';
import AssistantSemiBoldHebrew from '../fonts/assistant-hebrew-600-normal.woff2';
import AssistantRegularLatin from '../fonts/assistant-latin-400-normal.woff2';
import AssistantSemiBoldLatin from '../fonts/assistant-latin-600-normal.woff2';
import FredokaRegularHebrew from '../fonts/fredoka-hebrew-400-normal.woff2';
import FredokaMediumHebrew from '../fonts/fredoka-hebrew-500-normal.woff2';
import FredokaSemiBoldHebrew from '../fonts/fredoka-hebrew-600-normal.woff2';
import FredokaRegularLatin from '../fonts/fredoka-latin-400-normal.woff2';
import FredokaMediumLatin from '../fonts/fredoka-latin-500-normal.woff2';
import FredokaSemiBoldLatin from '../fonts/fredoka-latin-600-normal.woff2';
import PlexRegularHebrew from '../fonts/ibm-plex-sans-hebrew-hebrew-400-normal.woff2';
import PlexSemiBoldHebrew from '../fonts/ibm-plex-sans-hebrew-hebrew-600-normal.woff2';
import PlexBoldHebrew from '../fonts/ibm-plex-sans-hebrew-hebrew-700-normal.woff2';
import PlexRegularLatin from '../fonts/ibm-plex-sans-hebrew-latin-400-normal.woff2';
import PlexSemiBoldLatin from '../fonts/ibm-plex-sans-hebrew-latin-600-normal.woff2';
import PlexBoldLatin from '../fonts/ibm-plex-sans-hebrew-latin-700-normal.woff2';
import KarantinaBoldHebrew from '../fonts/karantina-hebrew-700-normal.woff2';
import KarantinaBoldLatin from '../fonts/karantina-latin-700-normal.woff2';
import type { Look } from './tokens';

/**
 * The same fonts for the app in a browser, instead of fonts.native.ts: small files, one for Hebrew
 * and one for Latin letters. The provider in theme.native.tsx asks for both names.
 */
export const fontFiles: Record<Look, Record<string, number>> = {
  precise: {
    'IBMPlexSansHebrew-Regular': PlexRegularHebrew,
    'IBMPlexSansHebrew-Regular-Latin': PlexRegularLatin,
    'IBMPlexSansHebrew-SemiBold': PlexSemiBoldHebrew,
    'IBMPlexSansHebrew-SemiBold-Latin': PlexSemiBoldLatin,
    'IBMPlexSansHebrew-Bold': PlexBoldHebrew,
    'IBMPlexSansHebrew-Bold-Latin': PlexBoldLatin,
  },
  bold: {
    'Assistant-Regular': AssistantRegularHebrew,
    'Assistant-Regular-Latin': AssistantRegularLatin,
    'Assistant-SemiBold': AssistantSemiBoldHebrew,
    'Assistant-SemiBold-Latin': AssistantSemiBoldLatin,
    'Karantina-Bold': KarantinaBoldHebrew,
    'Karantina-Bold-Latin': KarantinaBoldLatin,
  },
  friendly: {
    'Fredoka-Regular': FredokaRegularHebrew,
    'Fredoka-Regular-Latin': FredokaRegularLatin,
    'Fredoka-Medium': FredokaMediumHebrew,
    'Fredoka-Medium-Latin': FredokaMediumLatin,
    'Fredoka-SemiBold': FredokaSemiBoldHebrew,
    'Fredoka-SemiBold-Latin': FredokaSemiBoldLatin,
  },
};
