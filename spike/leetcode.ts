const [username = 'leetcode', yearArg = '2024'] = process.argv.slice(2);
const year = Number(yearArg);
if (!Number.isInteger(year) || year < 2008 || year > new Date().getFullYear()) {
  throw new Error('Provide a valid year, for example: pnpm tsx spike/leetcode.ts leetcode 2024');
}

const query = `query profile($username: String!, $year: Int) {
  matchedUser(username: $username) { username profile { ranking realName userAvatar }
    submitStatsGlobal { acSubmissionNum { difficulty count submissions } }
    userCalendar(year: $year) { activeYears streak totalActiveDays submissionCalendar }
    tagProblemCounts { advanced { tagName tagSlug problemsSolved }
      intermediate { tagName tagSlug problemsSolved } fundamental { tagName tagSlug problemsSolved } }
    languageProblemCount { languageName problemsSolved }
  }
  userContestRanking(username: $username) { attendedContestsCount rating globalRanking totalParticipants topPercentage }
  userContestRankingHistory(username: $username) { attended problemsSolved totalProblems rating ranking contest { title startTime } }
}`;

const variables = { username, year };
async function probe(label: string, url: string, init: RequestInit): Promise<void> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
    const body = await response.text();
    let parsed: unknown;
    try {
      const result: unknown = JSON.parse(body);
      if (typeof result === 'object' && result !== null && 'data' in result) {
        const data = (result as { data?: { matchedUser?: {
          username?: string; submitStatsGlobal?: { acSubmissionNum?: unknown[] };
          userCalendar?: { activeYears?: number[]; streak?: number; totalActiveDays?: number; submissionCalendar?: string };
          tagProblemCounts?: Record<string, unknown[]>; languageProblemCount?: unknown[];
        }; userContestRanking?: unknown; userContestRankingHistory?: unknown[] } }).data;
        const user = data?.matchedUser;
        let calendar: Record<string, number> = {};
        try { calendar = JSON.parse(user?.userCalendar?.submissionCalendar ?? '{}') as Record<string, number>; } catch { /* reported as invalid below */ }
        const epochs = Object.keys(calendar).map(Number).filter(Number.isFinite);
        parsed = {
          errors: (result as { errors?: unknown[] }).errors?.map((item) => typeof item === 'object' && item !== null && 'message' in item ? (item as { message: string }).message : 'GraphQL error'),
          matchedUser: user ? {
            username: user.username,
            acSubmissionNum: user.submitStatsGlobal?.acSubmissionNum,
            calendar: { activeYears: user.userCalendar?.activeYears, totalActiveDays: user.userCalendar?.totalActiveDays,
              streak: user.userCalendar?.streak, parsedDayCount: epochs.length,
              minDate: epochs.length ? new Date(Math.min(...epochs) * 1000).toISOString().slice(0, 10) : null,
              maxDate: epochs.length ? new Date(Math.max(...epochs) * 1000).toISOString().slice(0, 10) : null },
            tagCategoryCounts: Object.fromEntries(Object.entries(user.tagProblemCounts ?? {}).map(([key, value]) => [key, value.length])),
            languageCount: user.languageProblemCount?.length,
          } : null,
          contestHistoryEntries: data?.userContestRankingHistory?.length,
          contestRankingAvailable: data?.userContestRanking !== null && data?.userContestRanking !== undefined,
        };
      } else parsed = result;
    } catch { parsed = { invalidJson: true, bodyLength: body.length }; }
    console.log(JSON.stringify({ label, status: response.status, headers: {
      contentType: response.headers.get('content-type'), retryAfter: response.headers.get('retry-after')
    }, data: parsed }, null, 2));
  } catch (error) {
    console.log(JSON.stringify({ label, error: error instanceof Error ? error.message : 'Request failed' }));
  }
}

const body = JSON.stringify({ query, variables });
await probe('POST without browser headers', 'https://leetcode.com/graphql', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
});
await probe('POST with browser headers', 'https://leetcode.com/graphql', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 DEVWRAP research spike', Referer: 'https://leetcode.com/' }, body,
});
const getUrl = `https://leetcode.com/graphql?query=${encodeURIComponent(query)}&variables=${encodeURIComponent(JSON.stringify(variables))}`;
await probe('GET with browser headers', getUrl, {
  method: 'GET', headers: { 'User-Agent': 'Mozilla/5.0 DEVWRAP research spike', Referer: 'https://leetcode.com/' },
});
const nonexistentUrl = `https://leetcode.com/graphql?query=${encodeURIComponent(query)}&variables=${encodeURIComponent(JSON.stringify({ username: 'devwrap_nonexistent_user_2026', year }))}`;
await probe('GET nonexistent username', nonexistentUrl, {
  method: 'GET', headers: { 'User-Agent': 'Mozilla/5.0 DEVWRAP research spike', Referer: 'https://leetcode.com/' },
});
for (let i = 1; i <= 3; i++) {
  await probe(`rapid request ${i}`, 'https://leetcode.com/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 DEVWRAP research spike', Referer: 'https://leetcode.com/' }, body });
}
