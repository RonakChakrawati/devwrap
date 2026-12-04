import { z } from 'zod';
import type { WrapErrorCode } from '@/lib/providers/types';

/**
 * Input rules shared by every HTTP surface. The route and the page agree on the
 * floor: git itself did not exist before 2005, so no profile can hold data there.
 */
export const MIN_YEAR = 2005;

export const handleSchema = z.string().regex(/^[a-zA-Z0-9-]{1,39}$/);

export const yearSchema = z
  .string()
  .regex(/^\d{4}$/, 'year must be a four-digit year')
  .transform((value) => Number(value))
  .refine((year) => year >= MIN_YEAR && year <= new Date().getUTCFullYear(), {
    message: `year must be between ${MIN_YEAR} and the current year`,
  });

/** One status map for both the JSON route and the share image route. */
export const WRAP_ERROR_STATUS: Record<WrapErrorCode, number> = {
  NOT_FOUND: 404,
  INSUFFICIENT_DATA: 422,
  RATE_LIMITED: 429,
  UPSTREAM_UNAVAILABLE: 503,
  PARSE_ERROR: 502,
};

/**
 * Public copy. Upstream messages are never forwarded: "GitHub rejected the server
 * token" is a diagnostic, not something a visitor should read.
 */
export const WRAP_ERROR_MESSAGE: Record<WrapErrorCode, string> = {
  NOT_FOUND: 'GitHub has no profile with that handle.',
  INSUFFICIENT_DATA: 'GitHub recorded no contributions for that account in that year.',
  RATE_LIMITED: 'GitHub is rate limiting this server. Try again shortly.',
  UPSTREAM_UNAVAILABLE: 'The upstream request to GitHub failed.',
  PARSE_ERROR: 'The upstream response failed verification and was rejected.',
};

export function wrapErrorResponse(code: WrapErrorCode): Response {
  return Response.json(
    { ok: false, error: { code, message: WRAP_ERROR_MESSAGE[code] } },
    { status: WRAP_ERROR_STATUS[code] },
  );
}

/** A caller mistake, not an upstream failure: 400 with the same error shape. */
export function badRequestResponse(message: string): Response {
  return Response.json(
    { ok: false, error: { code: 'BAD_REQUEST', message } },
    { status: 400 },
  );
}
