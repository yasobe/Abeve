'use client';

import { PageError } from '@/page-error';

export default function LearnError({ reset }: { reset: () => void }) {
  return <PageError reset={reset} title="learn.title" />;
}
