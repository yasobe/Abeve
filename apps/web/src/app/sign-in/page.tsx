import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { config } from '@/env';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'כניסה' };

export default function SignInPage() {
  if (config.supabase === null) notFound();
  return (
    <main>
      <h1>כניסה</h1>
      <p>נשלח לך קוד במייל. אין צורך בסיסמה.</p>
      <SignInForm />
    </main>
  );
}
