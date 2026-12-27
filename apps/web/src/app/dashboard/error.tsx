'use client';

import { PageError } from '@/page-error';

export default function DashboardError({ reset }: { reset: () => void }) {
  return <PageError reset={reset} title="dashboard.title" />;
}
