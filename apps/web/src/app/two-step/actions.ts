'use server';

import { reportProblem, type PlainMessageKey } from '@repo/shared';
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
export async function startEnrollment(): Promise<EnrollState | { problem: PlainMessageKey }> {
  const client = await requireSession();
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError) return { problem: 'problem.unknown' };
  // Attempts that were never finished.
  for (const { id, status } of factors.all) {
    if (status === 'unverified') await client.auth.mfa.unenroll({ factorId: id });
  }
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp' });
  if (error) {
    reportProblem('Could not start the second step', error);
    return { problem: 'problem.unknown' };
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
  _previous: { problem: PlainMessageKey | null },
  form: FormData,
): Promise<{ problem: PlainMessageKey | null }> {
  const client = await requireSession();
  const input = inputSchema.safeParse({ factorId: form.get('factorId'), code: form.get('code') });
  if (!input.success) return { problem: 'twoStep.sixDigits' };
  const { error } = await client.auth.mfa.challengeAndVerify(input.data);
  if (error) {
    return {
      problem: error.status === 429 ? 'problem.too_many_attempts' : 'twoStep.wrongCode',
    };
  }
  redirect('/two-step');
}
