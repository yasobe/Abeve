import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy } from '@/content-security-policy';
import { config as env, telemetryConfig } from '@/env';
import { createSessionClient } from '@/server/session';

const HEADER = 'content-security-policy';

/** The pages that read the session. The others work without it. */
const WITH_SESSION = /^\/(dashboard|project|learn|two-step|sign-in)(\/|$)/;

/**
 * Says what each page may run, and renews an expired session before the page is drawn. It decides nothing
 * about access: every page checks that itself.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const policy = contentSecurityPolicy({
    nonce: btoa(crypto.randomUUID()),
    reportsTo: telemetryConfig.sentry?.url ?? null,
    isDevServer: process.env.NODE_ENV === 'development',
  });
  // Next.js reads the nonce from the request and puts it on its own code. This also replaces a policy that
  // a visitor sent.
  request.headers.set(HEADER, policy);
  const answer = () => {
    const response = NextResponse.next({ request });
    response.headers.set(HEADER, policy);
    return response;
  };

  let response = answer();
  if (
    env.supabase === null ||
    !WITH_SESSION.test(request.nextUrl.pathname) ||
    !request.cookies.getAll().some(({ name }) => name.startsWith('sb-'))
  ) {
    return response;
  }
  const client = createSessionClient(env.supabase, {
    getAll: () => request.cookies.getAll(),
    setAll: (changed) => {
      for (const { name, value } of changed) request.cookies.set(name, value);
      response = answer();
      for (const { name, value, options } of changed) response.cookies.set(name, value, options);
      response.headers.set('cache-control', 'private, no-store');
    },
  });
  await client.auth.getClaims();
  return response;
}

export const config = {
  // Every page, also one that does not exist. Not the API, which has no pages, and not the built files.
  matcher: ['/((?!api/|_next/static/|_next/image$).*)'],
};
