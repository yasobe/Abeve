import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createItemRepository } from '@repo/shared';
import { colors, ItemCard, radius, spacing } from '@repo/ui';
import { isDashboardOpen } from '@/dashboard-access';
import { config } from '@/env';

export const metadata: Metadata = { title: 'דשבורד' };

// User data must never be baked into the build.
export const dynamic = 'force-dynamic';

const dateFormat = new Intl.DateTimeFormat('he-IL', { dateStyle: 'medium', timeZone: 'UTC' });

export default async function DashboardPage() {
  if (!isDashboardOpen(config)) notFound();
  const items = await createItemRepository(config).list();

  return (
    <main>
      <h1>דשבורד</h1>
      {config.supabase === null && (
        <p
          role="note"
          style={{
            background: colors.noticeBackground,
            borderRadius: radius,
            color: colors.noticeText,
            padding: spacing.medium,
          }}
        >
          נתונים זמניים לדוגמה. עדיין לא מחובר שרת.
        </p>
      )}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <ItemCard title={item.title} subtitle={dateFormat.format(new Date(item.createdAt))} />
          </li>
        ))}
      </ul>
    </main>
  );
}
