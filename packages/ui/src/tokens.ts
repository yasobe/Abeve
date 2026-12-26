/** Design values shared by the web and native components. */
export const colors = {
  background: '#f6f7f9',
  surface: '#ffffff',
  border: '#d5d9e0',
  text: '#16202e',
  textMuted: '#546173',
  noticeBackground: '#fff4d6',
  noticeText: '#5c4400',
  accent: '#1f5fbf',
  danger: '#b3261e',
} as const;

export const spacing = { small: 8, medium: 16, large: 24 } as const;

export const radius = 12;

export const fontSize = { body: 16, small: 14, title: 28 } as const;
