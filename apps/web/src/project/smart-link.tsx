import Link from 'next/link';
import type { ReactNode } from 'react';

/** A page of this site, or an address outside it. */
export function SmartLink({ href, children }: { href: string; children: ReactNode }) {
  return href.startsWith('/') ? (
    <Link href={href} prefetch={false}>
      {children}
    </Link>
  ) : (
    <a href={href} rel="noreferrer">
      {children}
    </a>
  );
}
