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

interface PageProps {
  params: Promise<{ handle: string }>;
}

export const dynamic = 'force-dynamic';

/**
 * One fetch per request. `generateMetadata` and the page both need the wrap, so
 * React's `cache` holds the promise between them instead of hitting GitHub twice.
 */
const loadView = cache(async (login: string) =>
  buildStoryView(await fetchGitHubWrap(login)),
);

async function readTarget(params: PageProps['params']) {
  const { handle } = await params;

  if (!HANDLE_PATTERN.test(handle)) return null;

  // GitHub logins are case-insensitive; lowercasing keeps the cache key stable
  // and cannot change which account is read.
  return { login: handle.toLowerCase() };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const target = await readTarget(params);
  if (!target) return { title: 'Not found — DEVWRAP', robots: { index: false } };

  try {
    const view = await loadView(target.login);
    const name = view.displayName ?? `@${view.handle}`;
    const start = new Date(view.period.start).toISOString().slice(0, 7);
    const end = new Date(view.period.end).toISOString().slice(0, 7);
    const title = `${name} · ${start}–${end} — DEVWRAP`;
    const description = `${formatCount(view.total)} contributions, ${view.archetype.title}. Read straight from GitHub, never invented.`;
    const requestHeaders = await headers();
    const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host');
    const forwardedProto = requestHeaders.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
    const origin = host
      ? `${forwardedProto ?? 'http'}://${host}`
      : configuredOrigin ?? 'http://localhost:3000';
    const image = new URL(`/api/share/github/${view.handle}`, origin).toString();

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        url: `/w/github/${view.handle}`,
        images: [{ url: image, width: 1080, height: 1350, alt: `${name}, last 365 days` }],
      },
      twitter: { card: 'summary_large_image', title, description, images: [image] },
    };
  } catch (error) {
    if (error instanceof WrapError) {
      return {
        title: `@${target.login} — DEVWRAP`,
        description: 'This period could not be read from GitHub.',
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
    const view = await loadView(target.login);
    return <Story view={view} />;
  } catch (error) {
    if (error instanceof WrapError) {
      if (error.code === 'NOT_FOUND') notFound();
      return <ErrorCard code={error.code} handle={target.login} year={viewYear(error)} />;
    }
    throw error;
  }
}

function viewYear(error: WrapError): number {
  return new Date().getUTCFullYear();
}
