import { notFound } from 'next/navigation';
import { ErrorCard } from '@/components/story/ErrorCard';
import { Story } from '@/components/story/Story';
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

export default async function GitHubWrapPage({ params }: PageProps) {
  const { year: rawYear, handle } = await params;
  const year = Number(rawYear);
  const currentYear = new Date().getUTCFullYear();

  if (!YEAR_PATTERN.test(rawYear) || !HANDLE_PATTERN.test(handle)) notFound();
  if (!Number.isInteger(year) || year < MIN_YEAR || year > currentYear) notFound();

  // GitHub logins are case-insensitive; lowercasing keeps the cache key stable
  // and cannot change which account is read.
  const login = handle.toLowerCase();

  try {
    const wrap = await fetchGitHubWrap(login, year);
    return <Story view={buildStoryView(wrap)} />;
  } catch (error) {
    if (error instanceof WrapError) {
      // A missing account is a 404 for real, not a 200 with error styling.
      if (error.code === 'NOT_FOUND') notFound();
      return <ErrorCard code={error.code} handle={login} year={year} />;
    }
    throw error;
  }
}
