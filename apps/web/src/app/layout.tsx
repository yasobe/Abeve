import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { colors } from '@repo/ui';
import '@/env';
import './globals.css';

export const metadata: Metadata = {
  title: 'שם המוצר ייקבע בהמשך',
  description: 'תשתית לאפליקציה ולאתר',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body style={{ background: colors.background, color: colors.text }}>{children}</body>
    </html>
  );
}
