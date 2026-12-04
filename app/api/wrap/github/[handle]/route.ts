import { z } from 'zod';
import { fetchGitHubWrap } from '@/lib/providers/github';
import { WrapError, type WrapErrorCode } from '@/lib/providers/types';

export const dynamic = 'force-dynamic';

const MIN_YEAR = 2005;

const handleSchema = z.string().regex(/^[a-zA-Z0-9-]{1,39}$/);

const yearSchema = z
  .string()
  .regex(/^\d{4}$/)
  .transform((value) => Number(value))
  .refine((year) => year >= MIN_YEAR && year <= new Date().getUTCFullYear(), {
    message: `year must be between ${MIN_YEAR} and the current year`,
  });

const STATUS: Record<WrapErrorCode, number> = {
  NOT_FOUND: 404,
  INSUFFICIENT_DATA: 422,
  RATE_LIMITED: 429,
  UPSTREAM_UNAVAILABLE: 503,
  PARSE_ERROR: 502,
};

const MESSAGE: Record<WrapErrorCode, string> = {
  NOT_FOUND: 'GitHub has no profile with that handle.',
  INSUFFICIENT_DATA: 'GitHub recorded no contributions for that account in that year.',
  RATE_LIMITED: 'GitHub is rate limiting this server. Try again shortly.',
  UPSTREAM_UNAVAILABLE: 'The upstream request to GitHub failed.',
  PARSE_ERROR: 'The upstream response failed verification and was rejected.',
};

function failure(code: WrapErrorCode) {
  return Response.json(
    { ok: false, error: { code, message: MESSAGE[code] } },
    { status: STATUS[code] },
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ handle: string }> },
) {
  const { handle } = await params;
  const parsedHandle = handleSchema.safeParse(handle);
  const rawYear = new URL(request.url).searchParams.get('year');
  if (rawYear === null) {
    return Response.json(
      { ok: false, error: { code: 'BAD_REQUEST', message: 'year is required' } },
      { status: 400 },
    );
  }
  const parsedYear = yearSchema.safeParse(rawYear);

  if (!parsedHandle.success) {
    return Response.json(
      { ok: false, error: { code: 'BAD_REQUEST', message: 'handle is not a valid GitHub login' } },
      { status: 400 },
    );
  }
  if (!parsedYear.success) {
    return Response.json(
      {
        ok: false,
        error: {
          code: 'BAD_REQUEST',
          message: parsedYear.error.issues[0]?.message ?? 'year is invalid',
        },
      },
      { status: 400 },
    );
  }

  try {
    const wrap = await fetchGitHubWrap(parsedHandle.data.toLowerCase(), parsedYear.data);
    return Response.json({ ok: true, data: wrap });
  } catch (error) {
    if (error instanceof WrapError) return failure(error.code);
    console.error(JSON.stringify({ event: 'wrap_route_unexpected_error', handle, year: parsedYear.data }));
    return Response.json(
      { ok: false, error: { code: 'UNEXPECTED', message: 'Unexpected server error.' } },
      { status: 500 },
    );
  }
}
