import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { colors, ItemCard, radius, spacing } from '@repo/ui';
import { config } from '@/env';
import { getDashboardItems } from '@/server/dashboard-items';

/** The title would also tell everyone else that the page exists. */
export async function generateMetadata(): Promise<Metadata> {
  return (await getDashboardItems()) === null ? {} : { title: 'דשבורד' };
}

// User data must never be baked into the build.
export const dynamic = 'force-dynamic';

const dateFormat = new Intl.DateTimeFormat('he-IL', { dateStyle: 'medium', timeZone: 'UTC' });

export default async function DashboardPage() {
  // To everyone who is not an admin, the page does not exist.
  const repository = await getDashboardItems();
  if (repository === null) notFound();
  const items = await repository.list();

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
