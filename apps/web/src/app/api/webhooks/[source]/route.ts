import { getBackground } from '@/server/background';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ source: string }> },
): Promise<Response> {
  const { source } = await params;
  return (
    (await getBackground()?.handleWebhook(request, source)) ?? new Response(null, { status: 404 })
  );
}
