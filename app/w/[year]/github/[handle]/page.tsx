import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { ErrorCard } from '@/components/story/ErrorCard';
import { Story } from '@/components/story/Story';
import { formatCount } from '@/lib/format';
import { fetchGitHubWrap } from '@/lib/providers/github';
import { WrapError } from '@/lib/providers/types';
import { buildStoryView } from '@/lib/story-cards';

const HANDLE_PATTERN = /^[a-zA-Z0-9-]{1,39}$/;
const YEAR_PATTERN = /^\d{4}$/;
// The calendar buckets by commit author date, so years before GitHub existed can
// still hold activity. 2005 is the floor below which git itself did not exist.
const MIN_YEAR = 2005;

interface PageProps {
  params: Promise<{ year: string; handle: string }>;
}

export const dynamic = 'force-dynamic';

/**
 * One fetch per request. `generateMetadata` and the page both need the wrap, so
 * React's `cache` holds the promise between them instead of hitting GitHub twice.
 */
const loadView = cache(async (login: string, year: number) =>
  buildStoryView(await fetchGitHubWrap(login, year)),
);

async function readTarget(params: PageProps['params']) {
  const { year: rawYear, handle } = await params;
  const year = Number(rawYear);

  if (!YEAR_PATTERN.test(rawYear) || !HANDLE_PATTERN.test(handle)) return null;
  if (!Number.isInteger(year) || year < MIN_YEAR || year > new Date().getUTCFullYear()) return null;

  // GitHub logins are case-insensitive; lowercasing keeps the cache key stable
  // and cannot change which account is read.
  return { login: handle.toLowerCase(), year };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const target = await readTarget(params);
  if (!target) return { title: 'Not found — DEVWRAP', robots: { index: false } };

  try {
    const view = await loadView(target.login, target.year);
    const name = view.displayName ?? `@${view.handle}`;
    const title = `${name} · ${view.year} in code — DEVWRAP`;
    const description = `${formatCount(view.total)} contributions, ${view.archetype.title}. Read straight from GitHub, never invented.`;
    const requestHeaders = await headers();
    const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host');
    const forwardedProto = requestHeaders.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
    const origin = host
      ? `${forwardedProto ?? 'http'}://${host}`
      : configuredOrigin ?? 'http://localhost:3000';
    const image = new URL(`/api/share/github/${view.handle}?year=${view.year}`, origin).toString();

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        url: `/w/${view.year}/github/${view.handle}`,
        images: [{ url: image, width: 1080, height: 1350, alt: `${name}, ${view.year} in code` }],
      },
      twitter: { card: 'summary_large_image', title, description, images: [image] },
    };
  } catch (error) {
    if (error instanceof WrapError) {
      // The page renders the error card; the preview should not promise numbers.
      return {
        title: `@${target.login} · ${target.year} — DEVWRAP`,
        description: 'This year could not be read from GitHub.',
        robots: { index: false },
      };
    }
    throw error;
  }
}

export default async function GitHubWrapPage({ params }: PageProps) {
  const target = await readTarget(params);
  if (!target) notFound();

  try {
    const view = await loadView(target.login, target.year);
    return <Story view={view} />;
  } catch (error) {
    if (error instanceof WrapError) {
      // A missing account is a 404 for real, not a 200 with error styling.
      if (error.code === 'NOT_FOUND') notFound();
      return <ErrorCard code={error.code} handle={target.login} year={target.year} />;
    }
    throw error;
  }
}
