import 'server-only';

import { z } from 'zod';
import { getCache, wrapCacheKey, wrapCacheTtl } from '@/lib/cache';
import { normalizeGitHub, type GitHubUserPayload } from '@/lib/normalize';
import { WrapError } from '@/lib/providers/types';

const daySchema = z.object({ date: z.string(), contributionCount: z.number().int().nonnegative(), weekday: z.number().int() });
const repositorySchema = z.object({
  repository: z.object({ nameWithOwner: z.string(), stargazerCount: z.number().int().nonnegative(), primaryLanguage: z.object({ name: z.string() }).nullable() }),
  contributions: z.object({ totalCount: z.number().int().nonnegative() }),
});
const userSchema = z.object({
  login: z.string(), name: z.string().nullable(), avatarUrl: z.string(), createdAt: z.string(),
  followers: z.object({ totalCount: z.number().int().nonnegative() }), repositories: z.object({ totalCount: z.number().int().nonnegative() }),
  contributionsCollection: z.object({
    contributionYears: z.array(z.number().int()), restrictedContributionsCount: z.number().int().nonnegative(),
    totalCommitContributions: z.number().int().nonnegative(), totalPullRequestContributions: z.number().int().nonnegative(),
    totalPullRequestReviewContributions: z.number().int().nonnegative(), totalIssueContributions: z.number().int().nonnegative(),
    totalRepositoryContributions: z.number().int().nonnegative(),
    contributionCalendar: z.object({ totalContributions: z.number().int().nonnegative(), weeks: z.array(z.object({ contributionDays: z.array(daySchema) })) }),
    commitContributionsByRepository: z.array(repositorySchema),
  }),
});
const responseSchema = z.object({
  data: z.object({ rateLimit: z.object({ cost: z.number(), limit: z.number(), remaining: z.number(), resetAt: z.string() }), user: userSchema.nullable() }).optional(),
  errors: z.array(z.object({ message: z.string(), type: z.string().optional() })).optional(),
}).passthrough();

const query = `query GitHubWrap($login: String!, $from: DateTime!, $to: DateTime!) {
  rateLimit { cost limit remaining resetAt }
  user(login: $login) {
    login name avatarUrl createdAt
    followers { totalCount }
    repositories { totalCount }
    contributionsCollection(from: $from, to: $to) {
      contributionYears
      restrictedContributionsCount
      totalCommitContributions totalPullRequestContributions
      totalPullRequestReviewContributions totalIssueContributions
      totalRepositoryContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        repository { nameWithOwner stargazerCount primaryLanguage { name } }
        contributions { totalCount }
      }
    }
  }
}`;

function logWarn(handle: string, year: number, code: string, status?: number): void {
  console.warn(JSON.stringify({ event: 'github_provider_warning', provider: 'github', handle, year, code, status }));
}

export async function fetchGitHubWrap(handle: string): Promise<ReturnType<typeof normalizeGitHub>> {
  const cache = await getCache();
  const key = wrapCacheKey(handle);
  const cached = await cache.get<ReturnType<typeof normalizeGitHub> | { __kind: 'insufficient-data' }>(key);
  if (cached && '__kind' in cached) throw new WrapError('INSUFFICIENT_DATA', 'No contributions were recorded for this period.', 'github', 422);
  if (cached) return cached;
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new WrapError('UPSTREAM_UNAVAILABLE', 'GitHub data is unavailable: set GITHUB_TOKEN on the server.', 'github');
  const now = new Date();
  const from = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  const variables = { login: handle, from: toISODate(from), to: toISODate(now) };
  let payload: unknown;
  let lastStatus = 0;
  const deadline = Date.now() + 12_000;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0 && Date.now() > deadline) break;
    try {
      const response = await fetch('https://api.github.com/graphql', {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(8000),
      });
      lastStatus = response.status;
      const remaining = response.headers.get('x-ratelimit-remaining');
      if (response.status === 401) {
        logWarn(handle, 0, 'token rejected', 401);
        throw new WrapError('UPSTREAM_UNAVAILABLE', 'GitHub rejected the server token.', 'github', 401);
      }
      if (response.status === 403 || response.status === 429) {
        throw new WrapError(remaining === '0' ? 'RATE_LIMITED' : 'UPSTREAM_UNAVAILABLE', 'GitHub API request was rejected.', 'github', response.status);
      }
      if (response.status >= 500 && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 300 : 900));
        continue;
      }
      if (!response.ok) throw new WrapError('UPSTREAM_UNAVAILABLE', 'GitHub API request failed.', 'github', response.status);
      payload = await response.json();
      break;
    } catch (error) {
      if (error instanceof WrapError) throw error;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 300 : 900));
        continue;
      }
      logWarn(handle, 0, 'upstream timeout or network error', lastStatus || undefined);
      throw new WrapError('UPSTREAM_UNAVAILABLE', 'GitHub API request timed out or failed.', 'github', lastStatus || undefined, error);
    }
  }
  if (payload === undefined) throw new WrapError('UPSTREAM_UNAVAILABLE', 'GitHub API request failed.', 'github', lastStatus || undefined);
  const parsed = responseSchema.safeParse(payload);
  if (!parsed.success) {
    logWarn(handle, 0, `invalid response at ${parsed.error.issues[0]?.path.join('.') ?? 'unknown path'}`);
    throw new WrapError('PARSE_ERROR', 'GitHub returned an unexpected response.', 'github', 502);
  }
  const body = parsed.data;
  const user = body.data?.user;
  if (user === null || user === undefined) {
    const issue = body.errors?.[0];
    if (issue?.type === 'NOT_FOUND') throw new WrapError('NOT_FOUND', 'GitHub user was not found.', 'github', 404);
    if (issue?.type === 'RATE_LIMITED') throw new WrapError('RATE_LIMITED', 'GitHub rate limit reached.', 'github', 429);
    throw new WrapError('PARSE_ERROR', 'GitHub response did not include a user.', 'github', 502);
  }
  if (body.errors?.length) console.warn(JSON.stringify({ event: 'github_graphql_partial_error', handle, messages: body.errors.map((error) => error.message) }));
  const rateLimit = body.data?.rateLimit;
  if (rateLimit) {
    console.info(JSON.stringify({ event: 'github_rate_limit', cost: rateLimit.cost, remaining: rateLimit.remaining, resetAt: rateLimit.resetAt }));
    if (rateLimit.remaining < 50) console.warn(JSON.stringify({ event: 'github_rate_limit_low', remaining: rateLimit.remaining }));
  }
  const validatedUser = user as GitHubUserPayload;
  if (validatedUser.contributionsCollection.contributionCalendar.totalContributions === 0) {
    await cache.set(key, { __kind: 'insufficient-data' }, wrapCacheTtl());
    throw new WrapError('INSUFFICIENT_DATA', 'No contributions were recorded for this period.', 'github', 422);
  }
  const result = normalizeGitHub(validatedUser, variables.from, variables.to);
  await cache.set(key, result, wrapCacheTtl());
  return result;
}

function toISODate(date: Date): string {
  return date.toISOString();
}

export const githubQuery = query;
