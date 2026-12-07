/**
 * The absolute origin for metadata and the OG image.
 *
 * `og:image` must be an absolute URL, so every deploy needs one. Production
 * pins it with `NEXT_PUBLIC_SITE_URL`; previews deliberately do not, because a
 * branch deploy that reuses the production origin advertises a poster it is not
 * serving. On Vercel the platform variables fill the gap: the project's
 * production domain first, then this deployment's own host. Localhost exists
 * only so `pnpm build` and local runs do not crash.
 */
export function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '');
  if (configured) return configured;
  const platform = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (platform) return `https://${platform.replace(/\/+$/, '')}`;
  return 'http://localhost:3000';
}
