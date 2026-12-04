# Phase 0 data spike

Phase 0 is closed. The observations below were supplied as verified results and are recorded as such; no new GitHub network probe was run for this correction pass.

| check | result |
|---|---|
| GitHub calendar year range | 2024-01-01 through 2024-12-31 (366 days) and 2025 (365 days), exact full calendar range. |
| GitHub daily total reconciliation | PASS, 8/8: `torvalds` 2009, 2010, 2024, 2025; `kentcdodds` 2022, 2023, 2024, 2025. The sum of `contributionCalendar.weeks[].contributionDays[].contributionCount` equals `contributionCalendar.totalContributions`. Enforce this invariant in development and use it to validate parsing. |
| Category counters reconciliation | PASS only when `restrictedContributionsCount === 0`; FAIL otherwise. Verified `torvalds` 5/5 when restricted is zero. |
| Pre-account year | Full zero calendar with non-null user; classify `totalContributions === 0` as `INSUFFICIENT_DATA`. Verified `torvalds` 2006 and `kentcdodds` 2010/2011. |
| Missing GitHub login | `user === null`; classify as `NOT_FOUND`. |
| Private contribution count visibility | `restrictedContributionsCount` is visible to third parties when the profile owner enabled private contribution counts. Verified `kentcdodds`: 94/31/20/38 for 2022-2025. No OAuth required for this chip. |
| Rate limit | Measured on `kentcdodds` 2025: cost 1 point per full wrap query; limit is 5000 points/hour. Query `rateLimit { cost remaining resetAt }` and log it on every fetch; warn when `remaining < 50`. |
| Repository contribution result size | `commitContributionsByRepository(maxRepositories: 100)` returned 92 entries for `kentcdodds` in 2025. The Top Repos card needs only 3; flag possible truncation for accounts with very high repository counts. |
| LeetCode past-year calendar | Verified earlier for 2024 and 2025 using `lee215`; `userCalendar(year:)` returns past-year activity. Its calendar is submissions, not solved problems. |
| LeetCode difficulty, tag, and language counts | All-time only; label those metrics “all time”. Never infer per-year solved counts. |

## GitHub reconciliation rules

- **Hard invariant:** the sum of daily `contributionCount` values equals the calendar's `totalContributions`. Assert this in development.
- Do **not** assert that `totalContributions` equals commits + PRs + reviews + issues + new repositories. That equality held for `torvalds` in 5/5 checks with `restrictedContributionsCount === 0`, and failed when private contributions were present.
- Never calculate a private count by subtracting category counters from the total. Render three independent facts: **HEADLINE** = `totalContributions`, **PARTS** = category counters, **PRIVATE** = `restrictedContributionsCount` verbatim.

### Open question

For accounts with private contributions, `totalContributions - (commits + PRs + reviews + issues + new repositories)` does not equal `restrictedContributionsCount`. Verified for `kentcdodds` 2022-2025: differences of 105/108/50/66 versus restricted counts of 94/31/20/38. The reason is not established; do not invent an explanation.

## Availability and year hints

Query the requested year directly. Do not derive availability from `contributionYears`: it is unreliable. For example, `torvalds` reports years starting at 2011 despite 1,661 contributions in 2008 and 8 in 2007. Years 2006 for `torvalds` and 2010/2011 for `kentcdodds` returned full zero calendars with non-null users. A non-null user with a full zero calendar and `totalContributions === 0` is `INSUFFICIENT_DATA`; a null user is `NOT_FOUND`.

## LeetCode observations

For `lee215`, the 2024 calendar contained 6 active dates (2024-06-23 through 2024-12-29); the 2025 calendar contained 46 active dates (2025-01-05 through 2025-12-14). The sparse `submissionCalendar` JSON string maps Unix-second dates to submission counts. Normalize missing dates to zero only inside the requested range. Difficulty, tag, and language values are all-time totals.

POST with `Content-Type: application/json` succeeded without browser headers; GET with browser-like `User-Agent` and `Referer` succeeded. A nonexistent username returned HTTP 200, `matchedUser: null`, and a GraphQL error. Three rapid sequential requests returned HTTP 200; this small probe is not a rate-limit guarantee.

## Data model implications

- `PlatformWrap` carries per-metric coverage through required `metricCoverage` and may include `contributionYearsHint` only as an explicitly unreliable hint for a future Time Machine card.
- GitHub contribution totals and the restricted count are distinct reported values; never derive one from another.
- LeetCode all-time metrics must have `all-time-only` coverage; its calendar submission activity can have year-specific coverage.

## Phase 0 commands

- `pnpm install` — succeeded.
- `pnpm tsx spike/leetcode.ts lee215 2024` — succeeded.
- `pnpm tsx spike/leetcode.ts lee215 2025` — succeeded.
- Earlier GitHub live probes were blocked because `GITHUB_TOKEN` was unavailable. The results in this closed-gate report are the verified observations supplied for the correction pass, not results from a new probe here.

## Probes run

- `torvalds`: 2006, 2007, 2008, 2009, 2010, 2024, 2025.
- `kentcdodds`: 2010, 2011, 2012, 2022, 2023, 2024, 2025.
- `no_such_user_zzz_devwrap`: 2024.

## Known future issue

`create-next-app` rewrites `tsconfig.json`. During Phase 1 scaffolding, re-apply `moduleDetection`, `noUncheckedIndexedAccess`, `types: ["node"]`, and the `include` list after scaffolding, then add `baseUrl` and `paths` for `@/*`. Confirm `tsc` still exits 0 afterward.
