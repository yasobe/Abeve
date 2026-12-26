import { formatTime, LOCALE_NAMES, localeSchema } from '@repo/shared';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { BlockForm } from '@/dashboard/block-form';
import { Frame } from '@/dashboard/frame';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getLocale, getTranslate } from '@/server/locale';

export const generateMetadata = () => adminTitle('dashboard.users');
export const dynamic = 'force-dynamic';

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { admin } = await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  const user = id.success ? await admin.getUser(id.data) : null;
  if (user === null) notFound();
  const [t, locale] = [await getTranslate(), await getLocale()];
  const language = localeSchema.safeParse(user.locale);
  const time = (value: string | null) =>
    value === null ? t('dashboard.noValue') : formatTime(locale, value);

  const facts = [
    [t('users.email'), user.email],
    [t('users.name'), user.displayName ?? t('dashboard.noValue')],
    [t('users.status'), t(user.isBlocked ? 'users.blocked' : 'users.active')],
    [t('users.admin'), t(user.isAdmin ? 'dashboard.yes' : 'dashboard.no')],
    [t('users.created'), time(user.createdAt)],
    [t('users.lastSignIn'), time(user.lastSignInAt)],
    [t('users.sessions'), user.openSessions],
    [t('users.secondStep'), t(user.hasSecondStep ? 'dashboard.on' : 'dashboard.off')],
    [t('users.language'), language.success ? LOCALE_NAMES[language.data] : t('dashboard.noValue')],
    [t('users.id'), user.id],
  ] as const;

  return (
    <Frame title="dashboard.users">
      <Link href="/dashboard/users" prefetch={false}>
        {t('users.back')}
      </Link>
      <h2>
        <bdi>{user.email}</bdi>
      </h2>
      <dl className="facts">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {user.isAdmin && !user.isBlocked ? (
        <p className="quiet">{t('users.isAdmin')}</p>
      ) : (
        <BlockForm email={user.email} isBlocked={user.isBlocked} userId={user.id} />
      )}
    </Frame>
  );
}
