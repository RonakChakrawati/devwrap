# DEVWRAP

A year in review for developers, built the way Wrapped is built: a story of full-screen
cards, one giant number per card, a progress bar that fills as you advance, and a poster
you can save. The difference is that every visual is generated from the data — contour
plots, weekday bars, calendar bands — and every number is either fetched, derived by a
formula you can read, or absent.

GitHub is live at **[devwrap-three.vercel.app](https://devwrap-three.vercel.app)**. LeetCode has a
verified data spike (`SPIKE.md`) but no UI yet. Mix is not started.

## Honesty contract

This is the constraint the whole codebase is arranged around:

- Every number is fetched from the provider, derived by a documented formula, or not shown.
  Nothing is interpolated, smoothed, or invented.
- A card whose source is empty is dropped from the story rather than rendered as a zero
  (`buildCards` in `lib/story-cards.ts`).
- Private contributions are rendered verbatim from `restrictedContributionsCount` and are
  never computed as `total − parts`. For accounts with private activity the category
  counters genuinely do not reconcile, and the UI does not pretend they do.
- The calendar invariant (daily counts sum to the reported total) is asserted, not assumed.

## Running it

```bash
pnpm install
cp .env.example .env.local   # GITHUB_TOKEN, optional KV_*, NEXT_PUBLIC_SITE_URL
pnpm dev                     # http://localhost:3000
```

`GITHUB_TOKEN` is a personal access token with no scopes; the GraphQL API is used
unauthenticated-but-tokened, so the rate limit is 5000 points/hour instead of 60.

Optional: `KV_REST_API_URL` + `KV_REST_API_TOKEN` (Upstash) turn the response cache on.
Without them the app fetches on every request and is still correct, just slower.

## Gates

Two checks, both of which must pass before a commit:

```bash
pnpm typecheck
pnpm check:data   # 176 checks, no browser: providers, derivations, palettes, formulas
pnpm check:ui     # 12 checks, real Chrome via CDP: layout, contrast, motion, share PNG
```

`check:data` runs the provider against live GitHub when `GITHUB_TOKEN` is present and
asserts the reconciliation invariants; it also proves the poster palettes and that the
share route contains no literal hex. `check:ui` drives a real browser at 390×844,
1440×900, 1366×660, 900×600 and 700×500 and measures resolved colours and geometry off
the DOM, so a palette or layout regression fails with the card's name in the message.

Requires Chromium for the UI gate:

```bash
CHROME_PATH="/path/to/chrome" pnpm check:ui
```

## Deploy

Vercel, connected to `RonakChakrawati/devwrap`; every push to `main` is a production
deployment, other branches get previews.

| Variable | Required | Notes |
|---|---|---|
| `GITHUB_TOKEN` | yes | No-scope PAT. Without it the API returns 503 rather than inventing data. |
| `NEXT_PUBLIC_SITE_URL` | production | Absolute origin for `og:image`. The layout is static, so this is baked in at **build** time — set it before the first production build. Previews fall back to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | recommended | Upstash Redis via the Vercel Marketplace. Without it the cache is per-instance, so each cold function refetches GitHub. |

The build needs no secrets: both APIs and the story page are `force-dynamic`, so nothing
fetches at build time. `pnpm build` is verified with `.env.local` absent.

The share poster is CDN-cached for a day (`x-vercel-cache: HIT` on the second request);
the story page is deliberately `no-store`, because the rolling window moves every day.

## How it is put together

```
app/
  page.tsx                       landing + handle form
  w/github/[handle]/page.tsx     the story, server-rendered
  api/wrap/github/[handle]       JSON of the normalized wrap
  api/share/github/[handle]      Satori-rendered PNG poster
  not-found.tsx                  the 404 is a card too
components/story/                card shell, per-kind content, generative artwork
lib/
  providers/github.ts            GraphQL fetch + parse
  normalize.ts                   provider payload → PlatformWrap
  calendar-grid.ts               day grid → SVG paths
  story.ts                       derivations: streaks, weekday totals, peak day
  archetypes.ts                  rules that name the number that fired them
  contour.ts                     deterministic contour plot from (handle, year, index)
  story-cards.ts                 which cards exist for this profile
  theme.ts                       colourways and the poster palette (sole hex source)
scripts/check-data.ts            DOM-free gate
scripts/check-ui.ts              browser gate
```

**Windowing.** The story reads the last 365 days, not a calendar year. There is no year in
the URL, so a wrap generated in March is still a wrap of the last twelve months. Copy
never says "in the year"; it says "last 365 days".

**Cards.** First activity, dev status, total contributions, rhythm (weekday distribution),
longest streak, top languages, top repos, beyond commits, your week, share. Card order is
fixed; inclusion is data-dependent.

**Colour.** Five high-contrast print colourways. `cardThemeFor(handle, year, index)` hashes
the handle and rotates the palette per card, so a profile always gets the same sequence.
Each colourway carries `registerText` separately, because a stamp colour legible on one
ground is not legible on all five. The share poster has no palette of its own:
`posterPaletteFor` maps the share card's colourway onto poster roles. `lib/theme.ts` is the
only place hex literals live, because Satori cannot resolve CSS variables; components use
`var(--card-*)` exclusively.

**Layout.** Below 600px the card is full-bleed and owns the viewport. At and above 600px
(`story:` variant) it becomes a bounded 9:16 surface centred on the field, and its interior
scales with `--card-unit = var(--story-height) / 640`, so a short laptop window shows the
same composition, smaller, rather than a cropped one.

**Motion.** CSS transitions and `requestAnimationFrame` only; `prefers-reduced-motion`
disables snapping and jumps numerals to their final value.

## Share poster

`/api/share/github/[handle]` renders a 1080×1350 PNG with Satori, cached at
`s-maxage=86400`. Satori is stricter than the browser: every element with element children
needs an explicit `display: flex`, and a single style value of `undefined` fails the whole
render. The route's output is verified by the UI gate (status, headers, PNG magic bytes and
dimensions) and its palette by the data gate.
