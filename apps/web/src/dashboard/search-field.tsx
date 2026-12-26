'use client';

import { Field } from '@repo/ui';

/** A field listens to the keyboard, so it cannot be drawn only on the server. */
export function SearchField(props: { label: string; name: string; defaultValue: string }) {
  return <Field {...props} />;
}
