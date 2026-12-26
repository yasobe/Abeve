'use client';

import { ErrorState } from '@repo/ui';
import { useTranslate } from '@/language';

export default function DashboardError({ reset }: { reset: () => void }) {
  const t = useTranslate();
  return (
    <main>
      <h1>{t('dashboard.title')}</h1>
      <ErrorState onRetry={reset} retryLabel={t('action.retry')} text={t('status.loadFailed')} />
    </main>
  );
}
