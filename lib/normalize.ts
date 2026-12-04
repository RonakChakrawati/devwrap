import { WrapError, type ActivityDay, type Coverage, type PlatformWrap } from '@/lib/providers/types';

export interface GitHubDay { date: string; contributionCount: number; weekday: number }
export interface GitHubRepositoryContribution {
  repository: { nameWithOwner: string; stargazerCount: number; primaryLanguage: { name: string } | null };
  contributions: { totalCount: number };
}
export interface GitHubUserPayload {
  login: string; name: string | null; avatarUrl: string; createdAt: string;
  followers: { totalCount: number }; repositories: { totalCount: number };
  contributionsCollection: {
    contributionYears: number[]; totalCommitContributions: number; totalIssueContributions: number;
    totalPullRequestContributions: number; totalPullRequestReviewContributions: number;
    totalRepositoryContributions: number; restrictedContributionsCount: number;
    contributionCalendar: { totalContributions: number; weeks: { contributionDays: GitHubDay[] }[] };
    commitContributionsByRepository: GitHubRepositoryContribution[];
  };
}
export interface StoryItem { label: string; value: number; meta?: string }

export function normalizeGitHub(user: GitHubUserPayload, year: number, now = new Date()): PlatformWrap {
  const collection = user.contributionsCollection;
  const calendar = collection.contributionCalendar;
  const allDays = calendar.weeks.flatMap((week) => week.contributionDays);
  const daily: ActivityDay[] = allDays.filter((day) => day.date.startsWith(`${year}-`))
    .map((day) => ({ date: day.date, count: day.contributionCount })).sort((a, b) => a.date.localeCompare(b.date));
  const seen = new Set<string>();
  for (const day of daily) {
    if (seen.has(day.date)) throw new WrapError('PARSE_ERROR', 'GitHub returned duplicate contribution dates.', 'github');
    seen.add(day.date);
  }
  const sum = daily.reduce((total, day) => total + day.count, 0);
  if (process.env.NODE_ENV !== 'production') {
    const expectedDays = new Date(Date.UTC(year + 1, 0, 1)).getTime() - Date.UTC(year, 0, 1);
    const dayCount = expectedDays / 86400000;
    if (daily.length !== dayCount) throw new WrapError('PARSE_ERROR', 'GitHub calendar has an unexpected number of days.', 'github');
    if (sum !== calendar.totalContributions) throw new WrapError('PARSE_ERROR', 'GitHub calendar daily sum does not match its total.', 'github');
    if (seen.size !== daily.length) throw new WrapError('PARSE_ERROR', 'GitHub calendar contains duplicate dates.', 'github');
  }
  const yearlyCoverage: Coverage = year === now.getUTCFullYear() ? 'year-to-date' : 'full-year';
  const totals: Record<string, number> = {
    contributions: calendar.totalContributions, commits: collection.totalCommitContributions,
    pulls: collection.totalPullRequestContributions, reviews: collection.totalPullRequestReviewContributions,
    issues: collection.totalIssueContributions, newRepos: collection.totalRepositoryContributions,
    private: collection.restrictedContributionsCount,
  };
  const metricCoverage: Record<string, Coverage> = Object.fromEntries(
    Object.keys(totals).map((metric) => [metric, metric === 'contributions' || metric === 'private' ? yearlyCoverage : 'full-year']),
  );
  const repositories = collection.commitContributionsByRepository;
  const topRepos: StoryItem[] = [...repositories].sort((a, b) => b.contributions.totalCount - a.contributions.totalCount)
    .slice(0, 3).map(({ repository, contributions }) => ({ label: repository.nameWithOwner, value: contributions.totalCount, meta: `${repository.stargazerCount} stars` }));
  const languageCounts = new Map<string, number>();
  for (const item of repositories) {
    const language = item.repository.primaryLanguage?.name;
    if (language) languageCounts.set(language, (languageCounts.get(language) ?? 0) + item.contributions.totalCount);
  }
  const languages: StoryItem[] = [...languageCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => ({ label, value }));
  return {
    platform: 'github', handle: user.login, year, displayName: user.name, avatarUrl: user.avatarUrl, metricCoverage,
    // GitHub's contributionYears field is an unreliable availability hint.
    contributionYearsHint: collection.contributionYears,
    fetchedAt: now.toISOString(), activityUnit: 'contributions', totals, daily,
    topItems: { repos: topRepos, languages }, warnings: [],
  };
}
