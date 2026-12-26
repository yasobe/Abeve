'use client';

import { ErrorState } from '@repo/ui';
import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import { useTranslate } from '@/language';

export default function DashboardError({ reset }: { reset: () => void }) {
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
      <h1>{t('dashboard.title')}</h1>
      <ErrorState onRetry={retry} retryLabel={t('action.retry')} text={t('status.loadFailed')} />
    </main>
  );
}
