import { NextResponse, type NextRequest } from 'next/server';
import { config as env } from '@/env';
import { createSessionClient } from '@/server/session';

/** Renews an expired session before the page is drawn. It decides nothing: every page checks access. */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  if (
    env.supabase === null ||
    !request.cookies.getAll().some(({ name }) => name.startsWith('sb-'))
  ) {
    return response;
  }
  const client = createSessionClient(env.supabase, {
    getAll: () => request.cookies.getAll(),
    setAll: (changed) => {
      for (const { name, value } of changed) request.cookies.set(name, value);
      response = NextResponse.next({ request });
      for (const { name, value, options } of changed) response.cookies.set(name, value, options);
      response.headers.set('cache-control', 'private, no-store');
    },
  });
  await client.auth.getClaims();
  return response;
}

export const config = {
  matcher: ['/dashboard/:path*', '/project/:path*', '/learn/:path*', '/two-step', '/sign-in'],
};
