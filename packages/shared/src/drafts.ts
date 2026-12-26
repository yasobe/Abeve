import { z } from 'zod';

/**
 * What a person typed and did not send yet, as it is kept on the device. A draft that cannot be read
 * is an empty one.
 */
const reader =
  <Draft>(schema: z.ZodType<Draft>, empty: Draft) =>
  (stored: string | null): Draft => {
    try {
      // Stryker disable next-line StringLiteral: every text that is not JSON gives the empty draft
      return schema.parse(JSON.parse(stored ?? ''));
    } catch {
      return empty;
    }
  };

export interface ItemDraft {
  /** Changes with the title. So trying again with the same title never creates a second item. */
  id: string | null;
  title: string;
}
export const readItemDraft = reader<ItemDraft>(
  z.object({ id: z.uuid().nullable(), title: z.string() }),
  { id: null, title: '' },
);

/** Keep in sync with otp_expiry in supabase/config.jsonc. */
const CODE_LIFETIME_MS = 10 * 60 * 1000;

export interface SignInDraft {
  email: string;
  /** When the address was last typed or used. The next person on this device must not see it. */
  typedAt: number;
  /** The address a code was sent to, and when. The code itself is never kept. */
  sent: { to: string; at: number } | null;
}
export const readSignInDraft = reader<SignInDraft>(
  z
    .object({
      email: z.string(),
      typedAt: z.number(),
      sent: z.object({ to: z.string(), at: z.number() }).nullable(),
    })
    .refine(({ typedAt }) => Date.now() - typedAt < CODE_LIFETIME_MS),
  { email: '', typedAt: 0, sent: null },
);

/** People leave the app to read the mail. When they come back in time, they type the code. */
export function waitsForCode(draft: SignInDraft, now: number): boolean {
  return draft.sent !== null && now - draft.sent.at < CODE_LIFETIME_MS;
}
