import AssistantRegular from '../fonts/Assistant-Regular.ttf';
import AssistantSemiBold from '../fonts/Assistant-SemiBold.ttf';
import FredokaMedium from '../fonts/Fredoka-Medium.ttf';
import FredokaRegular from '../fonts/Fredoka-Regular.ttf';
import FredokaSemiBold from '../fonts/Fredoka-SemiBold.ttf';
import PlexBold from '../fonts/IBMPlexSansHebrew-Bold.ttf';
import PlexRegular from '../fonts/IBMPlexSansHebrew-Regular.ttf';
import PlexSemiBold from '../fonts/IBMPlexSansHebrew-SemiBold.ttf';
import KarantinaBold from '../fonts/Karantina-Bold.ttf';
import type { Look } from './tokens';

/** The files the app loads for a look, by the `native` names in tokens.ts. Licenses: ../fonts. */
export const fontFiles: Record<Look, Record<string, number>> = {
  precise: {
    'IBMPlexSansHebrew-Regular': PlexRegular,
    'IBMPlexSansHebrew-SemiBold': PlexSemiBold,
    'IBMPlexSansHebrew-Bold': PlexBold,
  },
  bold: {
    'Assistant-Regular': AssistantRegular,
    'Assistant-SemiBold': AssistantSemiBold,
    'Karantina-Bold': KarantinaBold,
  },
  friendly: {
    'Fredoka-Regular': FredokaRegular,
    'Fredoka-Medium': FredokaMedium,
    'Fredoka-SemiBold': FredokaSemiBold,
  },
};
