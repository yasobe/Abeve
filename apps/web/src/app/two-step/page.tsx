import { Button } from '@repo/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { signOut } from '@/app/sign-in/actions';
import { getTranslate } from '@/server/locale';
import { getSessionClient, hasSession } from '@/server/session';
import { TwoStepForm } from './two-step-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslate())('twoStep.title') };
}
export const dynamic = 'force-dynamic';

export default async function TwoStepPage() {
  const client = await getSessionClient();
  if (client === null) notFound();
  if (!(await hasSession(client))) redirect('/sign-in');

  const { data: level } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  const { data: factors, error } = await client.auth.mfa.listFactors();
  // The session was closed on the server, for example from another device.
  if (error) redirect('/sign-in');

  const t = await getTranslate();
  return (
    <main>
      <h1>{t('twoStep.title')}</h1>
      {level?.currentLevel === 'aal2' ? (
        <>
          <p>{t('twoStep.active')}</p>
          <Link href="/dashboard">{t('web.toDashboard')}</Link>
        </>
      ) : (
        <TwoStepForm factorId={factors.totp[0]?.id ?? null} />
      )}
      <form action={signOut}>
        <Button label={t('action.signOut')} type="submit" />
      </form>
    </main>
  );
}
