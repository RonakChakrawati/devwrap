import { fetchGitHubWrap } from '@/lib/providers/github';
import { WrapError } from '@/lib/providers/types';
import {
  badRequestResponse,
  handleSchema,
  wrapErrorResponse,
  yearSchema,
} from '@/lib/wrap-http';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ handle: string }> },
) {
  const { handle } = await params;
  const parsedHandle = handleSchema.safeParse(handle);
  const rawYear = new URL(request.url).searchParams.get('year');
  if (rawYear === null) return badRequestResponse('year is required');
  const parsedYear = yearSchema.safeParse(rawYear);

  if (!parsedHandle.success) return badRequestResponse('handle is not a valid GitHub login');
  if (!parsedYear.success) {
    return badRequestResponse(parsedYear.error.issues[0]?.message ?? 'year is invalid');
  }

  try {
    const wrap = await fetchGitHubWrap(parsedHandle.data.toLowerCase(), parsedYear.data);
    return Response.json({ ok: true, data: wrap });
  } catch (error) {
    if (error instanceof WrapError) return wrapErrorResponse(error.code);
    console.error(JSON.stringify({ event: 'wrap_route_unexpected_error', handle, year: parsedYear.data }));
    return Response.json(
      { ok: false, error: { code: 'UNEXPECTED', message: 'Unexpected server error.' } },
      { status: 500 },
    );
  }
}
