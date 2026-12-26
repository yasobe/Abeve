import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslate } from '@/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslate())('notFound.title') };
}

export default async function NotFoundPage() {
  const t = await getTranslate();
  return (
    <main>
      <h1>{t('notFound.title')}</h1>
      <p>{t('notFound.text')}</p>
      <Link href="/">{t('notFound.home')}</Link>
    </main>
  );
}
