/**
 * Design values shared by the web and native components. A look decides the colors, the fonts, the
 * sizes and the shapes. Components read them, and a screen never knows which look is on.
 * test/contrast.test.ts checks the colors of every look.
 */
const preciseLight = {
  /** Behind the title of a screen. */
  background: '#ffffff',
  /** Behind everything under the title. */
  content: '#ffffff',
  /** Fields, buttons and windows. */
  surface: '#ffffff',
  /** Between rows. Decoration only, so it may be pale. */
  border: '#dfe6e2',
  /** Around fields and buttons. A person must see where to touch. */
  controlBorder: '#6f8078',
  text: '#14231d',
  textMuted: '#51635b',
  noticeBackground: '#e6f0eb',
  noticeText: '#0b4a37',
  accent: '#0b6b4f',
  onAccent: '#ffffff',
  /** Behind a state that waits for someone. */
  highlight: '#cfe5da',
  onHighlight: '#0b4a37',
  danger: '#a63a12',
  onDanger: '#ffffff',
};
export type Colors = typeof preciseLight;
export type Scheme = 'light' | 'dark';

interface Font {
  /** For web pages: the name in fonts.css. */
  family: string;
  weight: number;
  /** For the app, where every weight is a font of its own: the name in fonts.native.ts. */
  native: string;
}

export interface LookTokens {
  colors: Record<Scheme, Colors>;
  fonts: Record<'regular' | 'strong' | 'heading' | 'row', Font>;
  fontSize: Record<'small' | 'body' | 'heading' | 'title' | 'row', number>;
  /** The space between the lines of a large title. */
  titleLine: number;
  radius: Record<'control' | 'window' | 'tag', number>;
  /** How thick a line is: between rows, and around fields and buttons. */
  line: Record<'row' | 'control', number>;
  /** How far a line between rows starts from the edge where the text starts. */
  lineInset: number;
  /** The details of a row under its name, or at the other end of the same line. */
  rows: 'stacked' | 'apart';
  /** How the open tab is marked in the navigation of the app. */
  tabs: 'icon' | 'underline' | 'pill';
}

const plex = (weight: 400 | 600 | 700, native: string): Font => ({
  family: 'IBM Plex Sans Hebrew',
  weight,
  native: `IBMPlexSansHebrew-${native}`,
});
/** Quiet and exact. White, one green, thin lines. */
const precise: LookTokens = {
  colors: {
    light: preciseLight,
    dark: {
      background: '#0f1714',
      content: '#0f1714',
      surface: '#17211d',
      border: '#2b3a33',
      controlBorder: '#74897f',
      text: '#e7efeb',
      textMuted: '#a3b5ac',
      noticeBackground: '#1a322a',
      noticeText: '#c3e3d6',
      accent: '#5cc4a0',
      onAccent: '#06281c',
      highlight: '#245040',
      onHighlight: '#d3efe3',
      danger: '#f29a78',
      onDanger: '#2f0f03',
    },
  },
  fonts: {
    regular: plex(400, 'Regular'),
    strong: plex(600, 'SemiBold'),
    heading: plex(700, 'Bold'),
    row: plex(600, 'SemiBold'),
  },
  fontSize: { small: 15, body: 17, heading: 20, title: 32, row: 17 },
  titleLine: 1.2,
  radius: { control: 14, window: 20, tag: 6 },
  line: { row: 1, control: 1 },
  lineInset: 20,
  rows: 'stacked',
  tabs: 'icon',
};

const assistant = (weight: 400 | 600, native: string): Font => ({
  family: 'Assistant',
  weight,
  native: `Assistant-${native}`,
});
const karantina: Font = { family: 'Karantina', weight: 700, native: 'Karantina-Bold' };
/** Loud. Huge narrow titles on pink, square corners, thick lines. */
const bold: LookTokens = {
  colors: {
    light: {
      background: '#f6b9cf',
      content: '#ffffff',
      surface: '#ffffff',
      border: '#4d0b22',
      controlBorder: '#4d0b22',
      text: '#4d0b22',
      textMuted: '#74304a',
      noticeBackground: '#fbdde8',
      noticeText: '#4d0b22',
      accent: '#4d0b22',
      onAccent: '#ffffff',
      highlight: '#4d0b22',
      onHighlight: '#f6b9cf',
      danger: '#9c1a00',
      onDanger: '#ffffff',
    },
    dark: {
      background: '#4d0b22',
      content: '#22060f',
      surface: '#33091a',
      border: '#a8607a',
      controlBorder: '#d18fa6',
      text: '#fbdde8',
      textMuted: '#e0a9bc',
      noticeBackground: '#4d0b22',
      noticeText: '#fbdde8',
      accent: '#f6b9cf',
      onAccent: '#33091a',
      highlight: '#f6b9cf',
      onHighlight: '#33091a',
      danger: '#ffb59e',
      onDanger: '#3a0a00',
    },
  },
  fonts: {
    regular: assistant(400, 'Regular'),
    strong: assistant(600, 'SemiBold'),
    heading: karantina,
    row: karantina,
  },
  fontSize: { small: 15, body: 17, heading: 34, title: 72, row: 28 },
  titleLine: 1,
  radius: { control: 0, window: 0, tag: 0 },
  line: { row: 2, control: 2 },
  lineInset: 0,
  rows: 'apart',
  tabs: 'underline',
};

const fredoka = (weight: 400 | 500 | 600, native: string): Font => ({
  family: 'Fredoka',
  weight,
  native: `Fredoka-${native}`,
});
/** Soft and warm. Light blue, one yellow, everything round. */
const friendly: LookTokens = {
  colors: {
    light: {
      background: '#cfe5f2',
      content: '#cfe5f2',
      surface: '#ffffff',
      border: '#a5c8dc',
      controlBorder: '#4f7f97',
      text: '#0d3547',
      textMuted: '#2d5568',
      noticeBackground: '#ffffff',
      noticeText: '#0d3547',
      accent: '#0d3547',
      onAccent: '#ffffff',
      highlight: '#ffc53d',
      onHighlight: '#0d3547',
      danger: '#a32a15',
      onDanger: '#ffffff',
    },
    dark: {
      background: '#0c2531',
      content: '#0c2531',
      surface: '#163645',
      border: '#2b5267',
      controlBorder: '#7ba3b8',
      text: '#e3f1f8',
      textMuted: '#a9c8d7',
      noticeBackground: '#163645',
      noticeText: '#e3f1f8',
      accent: '#cfe5f2',
      onAccent: '#0c2531',
      highlight: '#ffc53d',
      onHighlight: '#0c2531',
      danger: '#ffab99',
      onDanger: '#3d0d04',
    },
  },
  fonts: {
    regular: fredoka(400, 'Regular'),
    strong: fredoka(500, 'Medium'),
    heading: fredoka(600, 'SemiBold'),
    row: fredoka(500, 'Medium'),
  },
  fontSize: { small: 15, body: 17, heading: 21, title: 32, row: 18 },
  titleLine: 1.2,
  radius: { control: 27, window: 32, tag: 14 },
  line: { row: 1, control: 1 },
  lineInset: 20,
  rows: 'stacked',
  tabs: 'pill',
};

/** The names are the ones of `LOOKS` in packages/shared, which also says what the product uses. */
export const looks = { precise, bold, friendly };
export type Look = keyof typeof looks;

/** `page` is the space between the edge of the screen and its content. */
export const spacing = { small: 8, medium: 16, page: 20, large: 24 } as const;

/** Apple asks for 44, Android for 48. */
export const touchSize = 48;
