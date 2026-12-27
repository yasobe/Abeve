'use server';

import { captchaTokenSchema, emailSchema, type PlainMessageKey } from '@repo/shared';
import { notFound, redirect } from 'next/navigation';
import { getLocale } from '@/server/locale';
import { explain } from '@/server/problem';
import { authOf, getSessionClient } from '@/server/session';

export interface SignInState {
  /** The address that a code was sent to. `null` means the person still has to type it. */
  sentTo: string | null;
  problem: PlainMessageKey | null;
}

/** One form, two steps: first the address, then the code. */
export async function signIn(previous: SignInState, form: FormData): Promise<SignInState> {
  const client = await getSessionClient();
  if (client === null) notFound();
  const auth = authOf(client);

  if (form.get('step') === 'restart') return { sentTo: null, problem: null };
  const email = emailSchema.safeParse(form.get('email'));
  if (!email.success) return { sentTo: null, problem: 'problem.email' };

  try {
    if (form.get('step') === 'email') {
      // Nothing on the screen sends it yet. Task 21 in docs/HUMAN-TASKS.md turns the check on.
      const captcha = captchaTokenSchema.safeParse(form.get('captcha') ?? undefined);
      await auth.requestCode(email.data, await getLocale(), captcha.data);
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
