import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { config } from '@/env';
import { getTranslate } from '@/server/locale';
import { SignInForm } from './sign-in-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslate())('signIn.title') };
}

export default async function SignInPage() {
  if (config.supabase === null) notFound();
  const t = await getTranslate();
  return (
    <main>
      <h1>{t('signIn.title')}</h1>
      <p>{t('web.signInIntro')}</p>
      <SignInForm />
    </main>
  );
}
