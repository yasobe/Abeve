/** Design values shared by the web and native components. test/contrast.test.ts checks every pair. */
const light = {
  background: '#f6f7f9',
  surface: '#ffffff',
  /** Around cards. Decoration only, so it may be pale. */
  border: '#d5d9e0',
  /** Around fields and buttons. A person must see where to touch. */
  controlBorder: '#6b7789',
  text: '#16202e',
  textMuted: '#546173',
  noticeBackground: '#fff4d6',
  noticeText: '#5c4400',
  accent: '#1f5fbf',
  onAccent: '#ffffff',
  danger: '#b3261e',
  onDanger: '#ffffff',
};
export type Colors = typeof light;

const dark: Colors = {
  background: '#10151d',
  surface: '#1a212c',
  border: '#333d4c',
  controlBorder: '#8592a6',
  text: '#eef1f5',
  textMuted: '#aab4c3',
  noticeBackground: '#3a2f0b',
  noticeText: '#ffe08a',
  accent: '#8ab4f8',
  onAccent: '#10203a',
  danger: '#ffb4ab',
  onDanger: '#4a0b06',
};

export type Scheme = 'light' | 'dark';
export const palettes: Record<Scheme, Colors> = { light, dark };

export const spacing = { small: 8, medium: 16, large: 24 } as const;

export const radius = 12;

/** Apple asks for 44, Android for 48. */
export const touchSize = 48;

export const fontSize = { body: 16, small: 14, heading: 20, title: 28 } as const;
