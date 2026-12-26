import { getBackground } from '@/server/background';

export async function POST(
  request: Request,
  { params }: RouteContext<'/api/webhooks/[source]'>,
): Promise<Response> {
  const { source } = await params;
  return (
    (await getBackground()?.handleWebhook(request, source)) ?? new Response(null, { status: 404 })
  );
}
