'use server';

import { emailSchema } from '@repo/shared';
import { notFound, redirect } from 'next/navigation';
import { explain } from '@/server/problem';
import { authOf, getSessionClient } from '@/server/session';

export interface SignInState {
  /** The address that a code was sent to. `null` means the person still has to type it. */
  sentTo: string | null;
  problem: string | null;
}

/** One form, two steps: first the address, then the code. */
export async function signIn(previous: SignInState, form: FormData): Promise<SignInState> {
  const client = await getSessionClient();
  if (client === null) notFound();
  const auth = authOf(client);

  if (form.get('step') === 'restart') return { sentTo: null, problem: null };
  const email = emailSchema.safeParse(form.get('email'));
  if (!email.success) return { sentTo: null, problem: 'כתובת המייל לא תקינה.' };

  try {
    if (form.get('step') === 'email') {
      await auth.requestCode(email.data, 'he');
      return { sentTo: email.data, problem: null };
    }
    const code = form.get('code');
    await auth.verifyCode(email.data, typeof code === 'string' ? code : '');
  } catch (error) {
    return { sentTo: previous.sentTo, problem: explain(error) };
  }
  redirect('/two-step');
}

export async function signOut(): Promise<void> {
  const client = await getSessionClient();
  if (client !== null) await authOf(client).signOut();
  redirect('/');
}
