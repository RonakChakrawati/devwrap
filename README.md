# DEVWRAP — GitHub Product and Engineering Documentation

## 1. Product overview

DEVWRAP turns a GitHub profile’s recent activity into a personalized, shareable year-in-review story. It presents the profile as a sequence of full-screen cards, with one main insight per card, and finishes with a downloadable poster.

The GitHub experience covers the **last 365 days**, not a calendar year. It can include the current day, so its coverage is rolling and may be year-to-date in calendar terms. The app uses the GitHub contribution calendar and related GraphQL profile data to create the story.

### Product principles

- **Accuracy comes first.** Every number is fetched from GitHub or derived with an explicit calculation.
- **Missing data stays missing.** DEVWRAP omits unsupported or empty insights rather than filling them with estimates or misleading zeros.
- **Units stay clear.** Contributions, commits, pull requests, reviews, issues, and repository activity are distinct facts.
- **The story is personal and shareable.** Data-driven visuals and a downloadable PNG turn activity into a visual artifact.

The current implemented platform is GitHub. LeetCode has a data spike, but its story interface is not built. The combined Mix experience is future work.

## 2. User experience

### Landing page

The landing page introduces DEVWRAP and lets the visitor enter a GitHub username. The handle is validated before the app navigates to the profile story.

### GitHub story

A story is served at:

```text
/w/github/{handle}
```

The story uses full-screen, vertically snapped cards. Visitors can advance with touch or click zones and use keyboard controls. A progress indicator shows their position in the story. Reduced-motion preferences disable snapping and count-up motion.

The story may contain these insights, depending on the available data:

1. **First activity** — the first day with any GitHub contribution in the rolling window.
2. **Developer status** — a rule-based archetype with the triggering metric in its explanation.
3. **Total contributions** — the total reported by GitHub’s contribution calendar.
4. **Your rhythm** — activity pattern visualized from daily contribution data.
5. **Longest streak** — consecutive active days.
6. **Top languages** — absolute counts grouped by repository primary language.
7. **Top repositories** — repositories ranked by commit contributions.
8. **Beyond commits** — separate counts for pull requests, reviews, issues, and new repositories when available.
9. **Your week** — a view of activity across weekdays.
10. **Share** — a save action for the final poster.

The list is data-dependent. A card is left out when its source data is empty or unavailable. Low-activity profiles can therefore produce a shorter story.

### Share poster

The share endpoint is:

```text
/api/share/github/{handle}
```

It returns a **1080 × 1350 PNG** generated with Next.js `ImageResponse` and Satori. The poster brings together the profile avatar, contribution total, a calendar field based on daily activity, and selected repository, language, and streak details.

The endpoint is designed to return an attachment and uses cache headers for CDN caching. Its renderer uses flexbox-based layout because Satori supports a more limited set of CSS features than a browser.

## 3. Data sources and model

### GitHub GraphQL

The GitHub provider makes server-side requests to GitHub GraphQL. The requested data includes:

- Profile login, display name, avatar, account creation date, followers, and repository count.
- Contribution collection data for the requested rolling period.
- Contribution-calendar total and daily counts.
- Contribution category counts, including commits, pull requests, reviews, issues, repository contributions, and restricted contributions.
- Commit contributions by repository, with repository name, stars, primary language, and contribution count.
- GraphQL rate-limit cost, remaining quota, and reset time.

The server requires `GITHUB_TOKEN` to query GraphQL. The token must remain server-only and must never be sent to the browser or included in logs. If it is missing or rejected, the API returns an appropriate error rather than using an unauthenticated client-side fallback.

### Normalized data

The provider response is normalized into a shared `PlatformWrap` model. The normalized wrap includes:

- Platform and profile handle.
- The start and end dates of the rolling window.
- Coverage and fetch time.
- Activity unit and totals.
- A sorted daily activity array.
- Top repositories and languages.
- Warnings about data limitations.

The story page calls the provider on the server instead of making an HTTP request to its own API route. The JSON API remains available for clients that need a structured wrap response.

### Data integrity rules

The project enforces these core rules:

1. Daily activity dates are unique, sorted, and within the requested period.
2. The sum of the daily contribution counts equals GitHub’s contribution-calendar total.
3. Private contributions are shown using `restrictedContributionsCount` exactly as returned.
4. Private contributions are never inferred by subtracting category counts from the headline total.
5. Category counts and the contribution-calendar total are treated as separate facts because they may not reconcile.
6. Every derived insight comes from the normalized daily data or documented totals.
7. Provider errors are converted into typed wrap errors before reaching route boundaries.

For example, the headline is GitHub’s calendar total. Commits, pull requests, reviews, issues, and private contributions are displayed as independent measurements; they are not assumed to add up to the headline.

### LeetCode boundary

The existing LeetCode spike established that its calendar can report submissions for a requested year while difficulty, tag, and language totals are all-time statistics. Those all-time totals must not be described as year-specific solved counts. The LeetCode interface is outside the current GitHub implementation.

## 4. Derived insights

Derived metrics are implemented as pure functions so they can be reasoned about and checked independently of React and network requests.

Examples include:

- **Active days:** number of dates with activity greater than zero.
- **Longest streak:** longest run of consecutive active dates.
- **First activity:** earliest active date in the sorted daily array.
- **Peak day:** date with the highest daily count, using the first date when counts tie.
- **Weekday totals:** activity summed by UTC weekday.
- **Weekend share:** weekend activity divided by total activity, with zero handled explicitly.
- **Top languages:** repository primary languages weighted by each repository’s commit contribution count.
- **Archetype:** first matching rule from an ordered set of conditions, such as active-day count, longest streak, weekend share, or pull-request count.

These rules are documented in code and exercised by the data gate. They are not estimates or machine-generated predictions.

## 5. Visual system

The story uses a poster-inspired visual language with large typography, high-contrast colorways, profile imagery, and activity-based artwork. Card colors are selected deterministically from the profile and card position so a given profile receives a stable sequence.

Visual elements can include:

- Calendar bands generated from real daily activity.
- Contour artwork generated deterministically from the profile, period, and card index.
- Lists and bars built directly from repository, language, or weekday values.
- A final poster that reuses factual profile and activity data.

The app avoids using chart libraries; its visualizations are hand-built with SVG and CSS.

## 6. Technical architecture

### Stack

- Next.js 15 App Router
- React 19
- TypeScript with strict checking
- Tailwind CSS 4
- Zod for upstream payload validation
- Upstash Redis when configured, with an in-memory cache fallback
- `next/og` / Satori for PNG generation
- Hand-built SVG and CSS visualizations

### Main code areas

```text
app/
  page.tsx                           Landing page and GitHub handle form
  w/github/[handle]/page.tsx         Server-rendered GitHub story
  api/wrap/github/[handle]/route.ts  Normalized GitHub wrap JSON
  api/share/github/[handle]/route.tsx PNG poster generation
  not-found.tsx                      Not-found experience

components/story/
  Story.tsx                          Story navigation, snapping, progress
  Card.tsx                           Card frame and layout
  CardContent.tsx                    Content for each card type
  CardNumber.tsx                     Large count-up numbers
  CardArt.tsx                        Artwork and background treatment
  SaveShareCard.tsx                  Save interaction for the PNG

lib/
  providers/github.ts                Server-only GitHub GraphQL provider
  providers/types.ts                 Wrap data types and typed errors
  normalize.ts                       GraphQL data normalization
  calendar-grid.ts                   Calendar data to SVG geometry
  story.ts                           Pure metric derivations
  archetypes.ts                      Ordered archetype rules
  contour.ts                         Deterministic contour paths
  story-cards.ts                     Card inclusion and story view building
  theme.ts                           Story palettes and poster palette mapping
  cache.ts                           Upstash and in-memory cache
  wrap-http.ts                       API validation and error responses

scripts/
  check-data.ts                      Data and calculation gate
  check-ui.ts                        Chrome DevTools Protocol UI gate
```

### Caching

The cache interface supports generic `get` and `set` operations with a time-to-live. When Upstash credentials are configured, the app uses Redis. If the backend is absent or unavailable, the in-memory implementation keeps the application usable in local development. Cache keys are scoped to the GitHub handle and rolling window.

### Error handling

The JSON route returns a typed response envelope:

```json
{ "ok": true, "data": {} }
```

or:

```json
{ "ok": false, "error": { "code": "NOT_FOUND", "message": "..." } }
```

Errors map to suitable HTTP statuses, including not found, rate limited, upstream unavailable, parse error, and insufficient data. Invalid handles and malformed inputs are rejected before upstream data is used.

## 7. Validation and quality gates

DEVWRAP includes two committed gates:

- **Data gate:** checks provider normalization, calendar reconciliation, formulas, archetype selection, and deterministic artwork using fixtures and assertions.
- **UI gate:** drives a real Chrome instance through the Chrome DevTools Protocol. It checks the landing form, story card order and dimensions, scrolling, keyboard behavior, reduced motion, responsive layouts, metadata, and PNG response headers and dimensions.

The UI gate measures multiple viewport sizes, including a narrow mobile viewport and desktop/laptop dimensions. These gates are intended to catch both data-integrity regressions and visible layout failures.

## 8. Configuration and local setup

Install dependencies and start the app:

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

The app runs at `http://localhost:3000`.

Required configuration:

```text
GITHUB_TOKEN=
```

Optional configuration:

```text
KV_REST_API_URL=
KV_REST_API_TOKEN=
NEXT_PUBLIC_SITE_URL=
```

The GitHub token is used only on the server. Upstash variables enable shared Redis caching; without them, the in-memory fallback is used. `NEXT_PUBLIC_SITE_URL` provides the production origin used when generating absolute metadata URLs.

Useful commands:

```bash
pnpm typecheck
pnpm build
pnpm check:data
CHROME_PATH="/path/to/chrome" pnpm check:ui
```

The UI gate expects the app to be running already and a Chrome or Chromium binary to be available at `CHROME_PATH`.

## 9. Current scope and limitations

- GitHub is the implemented story and poster experience.
- The story covers a rolling 365-day window rather than a calendar-year route.
- GitHub GraphQL requires a server-side token.
- Repository language totals reflect repositories with a primary language and may not sum to all commits.
- GitHub’s category totals and contribution-calendar total can differ, especially when restricted contributions are present.
- LeetCode has a data spike, but no current story UI.
- The combined GitHub and LeetCode Mix is not implemented.

## Portfolio summary

DEVWRAP is a full-stack GitHub year-in-review app that converts profile activity into a scroll-driven story and downloadable poster. Its defining engineering principle is that every number must be traceable to GitHub data or a documented formula. The project combines server-side GraphQL, strict normalization, typed errors, caching, deterministic visualizations, responsive story cards, and automated data and browser gates.
