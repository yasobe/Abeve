'use server';

import {
  blockChangeSchema,
  parseSetting,
  reportProblem,
  type AdminRepository,
  type PlainMessageKey,
} from '@repo/shared';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { ActionResult } from '@/dashboard/confirm-action';
import { requireAdmin } from '@/server/admin';

// Anyone can call these with any value, without opening the page. So each one checks the person first,
// then what came, and the database checks the person again.

async function change<Input>(
  schema: z.ZodType<Input>,
  input: unknown,
  run: (admin: AdminRepository, input: Input) => Promise<PlainMessageKey | null>,
): Promise<ActionResult> {
  const { admin } = await requireAdmin();
  const checked = schema.safeParse(input);
  if (!checked.success) return { problem: 'problem.unknown' };
  try {
    const problem = await run(admin, checked.data);
    // Also when nothing changed, because then the page shows something old.
    revalidatePath('/dashboard', 'layout');
    return { problem };
  } catch (error) {
    reportProblem('An action of the dashboard failed', error);
    return { problem: 'problem.unknown' };
  }
}

const BLOCK_PROBLEMS = {
  done: null,
  unchanged: 'dashboard.changed',
  missing: 'users.missing',
  self: 'users.self',
  admin: 'users.isAdmin',
} as const;

export async function setBlocked(input: unknown): Promise<ActionResult> {
  return change(
    blockChangeSchema,
    input,
    async (admin, block) => BLOCK_PROBLEMS[await admin.setBlocked(block)],
  );
}

const seen = { key: z.string().min(1).max(200), seenAt: z.iso.datetime({ offset: true }) };

export async function setSwitch(input: unknown): Promise<ActionResult> {
  return change(z.object({ ...seen, enabled: z.boolean() }), input, async (admin, next) =>
    (await admin.setSwitch(next)) ? null : 'dashboard.changed',
  );
}

export async function setSetting(input: unknown): Promise<ActionResult> {
  return change(
    z.object({ ...seen, typed: z.string().max(1000) }),
    input,
    async (admin, { key, seenAt, typed }) => {
      const setting = (await admin.listSettings()).find((one) => one.key === key);
      if (setting === undefined) return 'dashboard.changed';
      const value = parseSetting(setting.value, typed);
      if (value === null) return 'switches.badValue';
      return (await admin.setSetting({ key, seenAt, value })) ? null : 'dashboard.changed';
    },
  );
}

export async function retryJob(input: unknown): Promise<ActionResult> {
  return change(z.uuid(), input, async (admin, id) =>
    (await admin.retryJob(id)) ? null : 'jobs.notStopped',
  );
}
