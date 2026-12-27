import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * A page of this site, or an address outside it. A place inside a page is left to the browser,
 * because `Link` does not say that the place changed.
 */
export function SmartLink({ href, children }: { href: string; children: ReactNode }) {
  return href.startsWith('/') && !href.includes('#') ? (
    <Link href={href} prefetch={false}>
      {children}
    </Link>
  ) : (
    <a href={href} rel="noreferrer">
      {children}
    </a>
  );
}
