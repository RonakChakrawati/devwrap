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

## Phase 1 verification (data layer)

All of the following were measured against the live API during Phase 1, not carried over from Phase 0.

### `weekday` semantics

GraphQL `contributionDays[].weekday` matched `Date#getUTCDay()` on **365/365** days for `kentcdodds` 2025. `0 = Sunday`, `6 = Saturday`. The weekday card uses the field directly; `lib/story.ts` still re-derives it from the date so the LeetCode provider can share the function.

### Current-year calendars

`torvalds` 2026 queried with `from 2026-01-01` and `to 2026-12-31` (a date range extending past today) returned:

- 365 days, `2026-01-01` through `2026-12-31`
- 27 days after today, **all zero**
- `totalContributions` `3740`, exactly the sum of the non-future days

So a 365/366-day length assertion is safe for every year, and the heatmap must render future days as "not yet" rather than "zero activity".

### Error shapes

| Case | HTTP | Body | Maps to |
|---|---|---|---|
| Missing login | 200 | `errors[0].type === "NOT_FOUND"`, `data.user === null` | `NOT_FOUND` |
| Bad token | **401** | `{ "message": "Bad credentials" }` — **no `errors[]` array** | `UPSTREAM_UNAVAILABLE` |
| Zero-contribution year | 200 | full zero calendar, `user` non-null | `INSUFFICIENT_DATA` |

The 401 body has a different shape from every other failure. Reading `body.errors[0]` before checking `res.status` throws `TypeError` on every auth failure. The provider checks status first.

### `server-only` is not resolvable outside Next

`import 'server-only'` compiles under `tsc` (Next ships the declaration) and builds under `next build` (Next aliases the specifier), but plain `tsx`/Node cannot resolve it. `server-only` is installed as a devDependency and the gate runs with `node --conditions=react-server`, which selects the package's no-op entry instead of the one that throws. A green `next build` did **not** catch this; only executing the provider did.

### Contour determinism

`contourPath(handle, year, cardIndex)` hashes `handle|year|cardIndex` with FNV-1a, seeds xorshift32, and emits a fixed number of closed Catmull-Rom splines. Verified: byte-identical on repeat calls, different across card indices and handles, ~2 KB per card. No `Math.random`, no `Date`, no `node:crypto`.

### Fixture ground truth

Independent of the app, computed from raw API responses:

| | kentcdodds 2025 | torvalds 2024 | torvalds 2007 |
|---|---|---|---|
| contributions | 5047 | 2892 | 8 |
| commits / pulls / reviews / issues / newRepos | 4421 / 151 / 274 / 112 / 23 | 2888 / 3 / 1 / 0 / 0 | 8 / 0 / 0 / 0 / 0 |
| private | 38 | 0 | 0 |
| active days | 281 | 343 | 4 |
| longest streak | 20 | 80 | 1 |
| first active day | 2025-01-02 | 2024-01-03 | 2007-06-18 |
| peak day | 2025-09-24 = 262 | 2024-07-15 = 55 | 2007-09-04 = 5 |
| weekday totals (Sun→Sat) | 132, 1044, 776, 800, 969, 977, 349 | — | — |
| weekend share | 0.095 | 0.226 | 0.000 |
| contributing repos | 92 (top 3 kept) | 1 | 1 |
| archetype | The Closer | The Machine | The Beginning |

`weekday totals` sum to `totalContributions` exactly in all three fixtures. `month totals` reconcile as well.

### Language weights do not fully decompose commits

`kentcdodds` 2025 weights by repo primary language give TypeScript 4015, JavaScript 293, HTML 109, Shell 3 — **4420 against 4421 commits**. At least one repo carries no `primaryLanguage`. The language card therefore shows an absolute count with the label "by repo primary language" and never a percentage or a pie chart, which would be internally inconsistent.

### Gate

`pnpm check:data` runs 84 assertions across the three fixtures, the three error paths, the coverage-key invariant, the contour determinism check, and locale-independent number formatting. Exit 0 is required before any UI work.

## Phase 1 verification (story shell)

Measured at 390 × 844 with mobile device metrics over the Chrome DevTools Protocol, driving the real page with `next dev`.

| URL | HTTP | Cards | Notes |
|---|---|---|---|
| `/w/2025/github/kentcdodds` | 200 | 10 | numeral `5,047`, 85.8px, glyph 223px wide |
| `/w/2007/github/torvalds` | 200 | 9 | numeral `8`; `beyond` card dropped because all four counters are 0 |
| `/w/2006/github/torvalds` | 200 | — | `INSUFFICIENT_DATA` card, "Nothing recorded" |
| `/w/2025/github/nosuchuserzzzdevwrap` | 404 | — | styled `not-found.tsx` |
| `/w/1999/github/torvalds` | 404 | — | year floor is 2005 |

Layout invariants at 390px: `document.scrollWidth === innerWidth` (no horizontal scroll), glyph never exceeds the 24px content inset, the label and the year never overlap, content bottom sits at 788px (56px clear of the viewport edge), and one card fills exactly `100dvh`. Accent cycling after drops gave each of `--accent-1..5` exactly 4 uses across 10 cards; indices 3 and 7 inverted.

Count-up: measured mid-flight at `5,039` 900ms after activation, settling at `5,047` — the animation runs and lands on the true value. With `--force-prefers-reduced-motion`, `scroll-snap-type` is `none` and the numeral reads `5,047` 250ms after activation, i.e. no count-up.

API route statuses: `200` success, `422` `INSUFFICIENT_DATA`, `400` for a missing year, a malformed year and a malformed handle, `404` unknown login.

Dev-mode cache: `cache_miss` on every request because HMR re-evaluates modules and the in-memory Map is per module instance. That is a dev artifact; the gate proves `cache_hit` with zero upstream calls in a single process.

### Year floor

The calendar buckets by commit author date, so years before GitHub itself hold activity: `torvalds` 2007 returns 8 contributions and is a gate fixture. The original 2008 floor hid it. The floor is now 2005, below which git did not exist.


## Phase 1 verification (share surface)

The share image is a real route, not a screenshot: `GET /api/share/github/{handle}?year={year}` returns an `ImageResponse` at 1080 × 1350. Measured with `next start` on the production build.

| Request | HTTP | Result |
|---|---|---|
| `kentcdodds` 2025 | 200 | `image/png`, 112,900 bytes, 1080 × 1350, RGBA |
| `torvalds` 2007 | 200 | `image/png`, 137,850 bytes (9-card layout, accent 4) |
| `nosuchuserzzzdevwrap` 2025 | 404 | JSON error envelope |
| `kentcdodds` 2005 | 422 | `INSUFFICIENT_DATA`, nothing drawn |
| no `year` / `year=ab` / `year=1999` | 400 | `BAD_REQUEST` with public copy |

Headers: `cache-control: public, max-age=0, s-maxage=86400, stale-while-revalidate=604800` and `content-disposition: inline; filename="devwrap-{handle}-{year}.png"`. `inline` keeps the same URL valid as an `og:image`; the story's link still downloads through its `download` attribute.

Story metadata for `kentcdodds` 2025: title `Kent C. Dodds · 2025 in code — DEVWRAP`, `og:description` `5,047 contributions, The Closer. Read straight from GitHub, never invented.`, `og:image` `…/api/share/github/kentcdodds?year=2025` 1080 × 1350. `generateMetadata` and the page share one React `cache`d fetch: the server log shows exactly one cache lookup per page render.

### Satori constraints found the hard way

- No CSS custom properties. `lib/theme.ts` is the single file allowed colour literals; Satori needs hex.
- The default font is the only one available (Satori wants TTF/OTF), so the share image is regular weight. Font parity is deferred.
- A JSX child that is a **number** counts as multiple children: `{view.year}` throws `Expected <div> to have explicit "display: flex"`, `{`${view.year}`}` renders.
- Adjacent text children (`@{handle}`, `{total} contributions`) throw the same error; use one template literal.
- `svg` + `path` render, so the share image reuses the card's deterministic contour path.

### Stacking fix

`Card`'s content wrapper no longer creates a stacking context, so the share link sets `relative z-20` and clears Story's fixed tap zones at `z-10`. Verified via CDP: `elementFromPoint` at the link's centre returns the anchor, while a tap on the right zone of card 0 still advances to card 1.

Share card at 390 × 844: `2025` glyph, line "That is the year. Take it with you.", meta `KENT C. DODDS · @KENTCDODDS` / `5,047 CONTRIBUTIONS` / `THE CLOSER`, link `146 × 35` at `y = 754` inside the viewport. 21/21 browser checks passed, including the landing-page form round trip and reduced motion disabling snap.


## Known future issue

`create-next-app` rewrites `tsconfig.json`. During Phase 1 scaffolding, re-apply `moduleDetection`, `noUncheckedIndexedAccess`, `types: ["node"]`, and the `include` list after scaffolding, then add `baseUrl` and `paths` for `@/*`. Confirm `tsc` still exits 0 afterward.

Not applicable in the end: the directory was non-empty, so the scaffold was written manually and `tsconfig.json` was never overwritten.
