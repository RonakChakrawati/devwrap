import { fetchGitHubWrap } from '@/lib/providers/github';
import { WrapError } from '@/lib/providers/types';
import {
  badRequestResponse,
  handleSchema,
  wrapErrorResponse,
} from '@/lib/wrap-http';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ handle: string }> },
) {
  const { handle } = await params;
  const parsedHandle = handleSchema.safeParse(handle);

  if (!parsedHandle.success) return badRequestResponse('handle is not a valid GitHub login');

  try {
    const wrap = await fetchGitHubWrap(parsedHandle.data.toLowerCase());
    return Response.json({ ok: true, data: wrap });
  } catch (error) {
    if (error instanceof WrapError) return wrapErrorResponse(error.code);
    console.error(JSON.stringify({ event: 'wrap_route_unexpected_error', handle }));
    return Response.json(
      { ok: false, error: { code: 'UNEXPECTED', message: 'Unexpected server error.' } },
      { status: 500 },
    );
  }
}
