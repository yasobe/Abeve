'use server';

import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { getSessionClient, hasSession } from '@/server/session';

async function requireSession() {
  const client = await getSessionClient();
  if (client === null) notFound();
  if (!(await hasSession(client))) redirect('/sign-in');
  return client;
}

export interface EnrollState {
  factorId: string;
  /** A picture for the authenticator app, as a data: address. */
  qrCode: string;
  /** For typing by hand. Shown once, and never stored here. */
  secret: string;
}

/** Starts adding a second step. It counts only after the first code was typed. */
export async function startEnrollment(): Promise<EnrollState | { problem: string }> {
  const client = await requireSession();
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError) return { problem: 'משהו השתבש. אפשר לנסות שוב.' };
  // Attempts that were never finished.
  for (const { id, status } of factors.all) {
    if (status === 'unverified') await client.auth.mfa.unenroll({ factorId: id });
  }
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp' });
  if (error) {
    console.error('Could not start the second step', error);
    return { problem: 'משהו השתבש. אפשר לנסות שוב.' };
  }
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

const inputSchema = z.object({
  factorId: z.uuid(),
  code: z
    .string()
    .transform((code) => code.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6}$/)),
});

/** Checks a code from the authenticator app. The server ties the factor to the signed-in person. */
export async function confirmSecondStep(
  _previous: { problem: string | null },
  form: FormData,
): Promise<{ problem: string | null }> {
  const client = await requireSession();
  const input = inputSchema.safeParse({ factorId: form.get('factorId'), code: form.get('code') });
  if (!input.success) return { problem: 'הקוד הוא 6 ספרות.' };
  const { error } = await client.auth.mfa.challengeAndVerify(input.data);
  if (error) {
    return {
      problem:
        error.status === 429
          ? 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות.'
          : 'הקוד לא נכון. הוא מתחלף כל חצי דקה.',
    };
  }
  redirect('/two-step');
}
