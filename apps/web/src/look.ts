import 'server-only';
import { lookSchema, type LookChoice } from '@repo/shared';
import { cookies } from 'next/headers';
import { config } from '@/env';

const COOKIE = 'look';
const YEAR_SECONDS = 365 * 24 * 60 * 60;

/** The look this browser chose on the design page. The first one until then. */
export async function getLook(): Promise<LookChoice> {
  return lookSchema.parse((await cookies()).get(COOKIE)?.value);
}

export async function saveLook(look: LookChoice): Promise<void> {
  (await cookies()).set(COOKIE, look, {
    httpOnly: true,
    maxAge: YEAR_SECONDS,
    sameSite: 'lax',
    secure: config.appEnv !== 'development',
  });
}
