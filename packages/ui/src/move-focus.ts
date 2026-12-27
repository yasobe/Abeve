import type { KeyboardEvent } from 'react';

/**
 * Moves the keyboard between the parts of one component, as people expect from a menu and from tabs:
 * https://www.w3.org/WAI/ARIA/apg/patterns. `next` and `previous` are the keys, by direction.
 */
export function moveFocus(
  event: KeyboardEvent<HTMLElement>,
  role: 'menuitem' | 'menuitemradio' | 'tab',
  next: string,
  previous: string,
): void {
  const parts = [...event.currentTarget.querySelectorAll<HTMLElement>(`[role=${role}]`)];
  const now = parts.findIndex((part) => part === document.activeElement);
  const target = {
    [next]: (now + 1) % parts.length,
    [previous]: (now - 1 + parts.length) % parts.length,
    Home: 0,
    End: parts.length - 1,
  }[event.key];
  if (target === undefined) return;
  event.preventDefault();
  parts[target]?.focus();
}
