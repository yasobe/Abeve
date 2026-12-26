'use client';

import type { PlainMessageKey } from '@repo/shared';
import { ErrorState } from '@repo/ui';
import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import { useTranslate } from '@/language';

/** What a page that needs an admin shows when it could not be made. */
export function PageError({ title, reset }: { title: PlainMessageKey; reset: () => void }) {
  const t = useTranslate();
  const router = useRouter();
  // The page was made on the server, so it has to be asked for again. `reset` alone shows the old answer.
  const retry = () => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };
  return (
    <main>
      <h1>{t(title)}</h1>
      <ErrorState onRetry={retry} retryLabel={t('action.retry')} text={t('status.loadFailed')} />
    </main>
  );
}
