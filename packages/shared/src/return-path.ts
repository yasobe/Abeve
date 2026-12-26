/**
 * Where to go after signing in. The value comes from the address, so anyone can write it: only a
 * screen of this app is accepted, and never another website.
 */
export const RETURN_PATHS = ['/', '/settings', '/items/new'] as const;
export type ReturnPath = (typeof RETURN_PATHS)[number];

export function safeReturnPath(value: unknown): ReturnPath {
  return RETURN_PATHS.find((path) => path === value) ?? '/';
}
