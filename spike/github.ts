const [handle = 'torvalds', yearArg = '2024'] = process.argv.slice(2);
const year = Number(yearArg);
const token = process.env.GITHUB_TOKEN;

if (!Number.isInteger(year) || year < 2008 || year > new Date().getFullYear()) {
  throw new Error('Provide a valid past year, for example: pnpm tsx spike/github.ts torvalds 2024');
}
if (!token) {
  console.error('UPSTREAM_UNAVAILABLE: GITHUB_TOKEN is required for GitHub GraphQL.');
  process.exitCode = 2;
} else {
  const query = `query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      login name avatarUrl followers { totalCount } repositories { totalCount }
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions totalIssueContributions totalPullRequestContributions
        totalPullRequestReviewContributions totalRepositoryContributions restrictedContributionsCount
        contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
        commitContributionsByRepository(maxRepositories: 100) {
          repository { nameWithOwner stargazerCount primaryLanguage { name } }
          contributions { totalCount }
        }
      }
    }
  }`;
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: handle, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` } }),
    signal: AbortSignal.timeout(8000),
  });
  const data: unknown = await response.json();
  console.log(JSON.stringify({ status: response.status, data }, null, 2));
}
