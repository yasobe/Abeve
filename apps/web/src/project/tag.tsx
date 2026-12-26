import type { ReactNode } from 'react';

/** `attention` waits for someone. `unknown` must never look as if all is well. */
export type Tone = 'plain' | 'attention' | 'unknown';

/** One word about the state of something. The word says it all, and the color only repeats it. */
export function Tag({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className="tag" data-tone={tone}>
      {children}
    </span>
  );
}
