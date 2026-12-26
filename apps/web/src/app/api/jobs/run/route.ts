import { getBackground } from '@/server/background';

/** A schedule calls this every minute, with the cron secret. */
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  return (await getBackground()?.handleRun(request)) ?? new Response(null, { status: 404 });
}
