import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { signOut } from '@/app/sign-in/actions';
import { getSessionClient, hasSession } from '@/server/session';
import { TwoStepForm } from './two-step-form';

export const metadata: Metadata = { title: 'אימות דו-שלבי' };
export const dynamic = 'force-dynamic';

export default async function TwoStepPage() {
  const client = await getSessionClient();
  if (client === null) notFound();
  if (!(await hasSession(client))) redirect('/sign-in');

  const { data: level } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  const { data: factors, error } = await client.auth.mfa.listFactors();
  // The session was closed on the server, for example from another device.
  if (error) redirect('/sign-in');

  return (
    <main>
      <h1>אימות דו-שלבי</h1>
      {level?.currentLevel === 'aal2' ? (
        <p>
          האימות הדו-שלבי פעיל. <Link href="/dashboard">לדשבורד</Link> נכנס רק מי שקיבל תפקיד מנהל.
        </p>
      ) : (
        <TwoStepForm factorId={factors.totp[0]?.id ?? null} />
      )}
      <form action={signOut}>
        <button type="submit">יציאה</button>
      </form>
    </main>
  );
}
