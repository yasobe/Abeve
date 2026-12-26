'use client';

import { PageError } from '@/page-error';

export default function ProjectError({ reset }: { reset: () => void }) {
  return <PageError reset={reset} title="project.title" />;
}
