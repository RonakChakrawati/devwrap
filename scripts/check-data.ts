import { readFileSync } from 'node:fs';
import { contourPath } from '@/lib/contour';
import { formatCount, pluralCount } from '@/lib/format';
import { fetchGitHubWrap } from '@/lib/providers/github';
import { pickArchetype } from '@/lib/archetypes';
import { deriveStoryStats } from '@/lib/story';
import { buildCards } from '@/lib/story-cards';
import { calendarArt } from '@/lib/calendar-grid';
import { rankRows, shareRows, weekSegments, weekdayBars } from '@/lib/story-visuals';
import { WrapError, type WrapErrorCode } from '@/lib/providers/types';
import { cardThemes, posterPaletteFor, type PosterPalette } from '@/lib/theme';

const failures: string[] = [];
let checks = 0;

function check(label: string, ok: boolean, detail: string): void {
  checks += 1;
  if (!ok) failures.push(`${label} — ${detail}`);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${detail}`);
}

const handles: string[] = ['kentcdodds', 'torvalds'];

for (const handle of handles) {
  const tag = `${handle} rolling`;
  const wrap = await fetchGitHubWrap(handle);
  const stats = deriveStoryStats(wrap);
  const cards = buildCards(wrap, stats);

  const sum = wrap.daily.reduce((total, day) => total + day.count, 0);
  check(`${tag} daily sum`, sum === wrap.totals.contributions, `sum=${sum}, total=${wrap.totals.contributions}`);

  const coverageKeys = Object.keys(wrap.metricCoverage).sort().join(',');
  const totalKeys = Object.keys(wrap.totals).sort().join(',');
  check(`${tag} coverage keys match totals keys`, coverageKeys === totalKeys, coverageKeys);

  check(`${tag} period start present`, typeof wrap.period.start === 'string' && wrap.period.start.length > 0, wrap.period.start);
  check(`${tag} period end present`, typeof wrap.period.end === 'string' && wrap.period.end.length > 0, wrap.period.end);

  const repos = wrap.topItems.repos ?? [];
  check(`${tag} repos is array`, Array.isArray(repos), `${Array.isArray(repos)}`);

  check(`${tag} beyondCommits length`, stats.beyondCommits.length === 4, `${stats.beyondCommits.length}`);
  check(`${tag} privateCount verbatim`, stats.privateCount === (wrap.totals.private ?? 0), `${stats.privateCount}`);
  const layouts = new Set(cards.map((card) => card.layout));
  check(`${tag} distinct layouts`, layouts.size >= 4, `${layouts.size}`);
  check(`${tag} share last`, cards.at(-1)?.kind === 'share', `${cards.at(-1)?.kind ?? 'none'}`);
  for (const card of cards) {
    check(`${tag} ${card.kind} calendar matches layout`, card.layout === 'field' ? card.calendar?.paths.length === 3 : card.calendar === null, `${card.calendar?.paths.length ?? 0} paths`);
  }
  const art = calendarArt(wrap.daily);
  check(`${tag} calendar active cells`, art.cells === stats.activeDays, `${art.cells} vs ${stats.activeDays}`);
  const bucketCells = art.paths.reduce((sum, path) => sum + (path.match(/M/g)?.length ?? 0), 0);
  check(`${tag} calendar bucket union`, bucketCells === art.cells, `${bucketCells} vs ${art.cells}`);
  check(`${tag} calendar deterministic`, JSON.stringify(art) === JSON.stringify(calendarArt(wrap.daily)), `${art.columns} columns`);
  check(`${tag} calendar half-year dimensions`, art.rows === 7 * art.bands && art.columns === Math.ceil(art.weeks / 2) && art.columns * art.bands >= art.weeks, `${art.columns}x${art.rows}, ${art.weeks} weeks`);

  const expectedLayouts: Record<string, string> = {
    'first-commit': 'monument', archetype: 'index', contributions: 'field', rhythm: 'field',
    streak: 'monument', languages: 'split', repos: 'split', beyond: 'grid', week: 'field', share: 'index',
  };
  check(`${tag} layout map is exact`, cards.every((card) => card.layout === expectedLayouts[card.kind]), cards.map((card) => `${card.kind}:${card.layout}`).join(' '));

  const bars = weekdayBars(stats.weekdayTotals);
  const barPeak = Math.max(...stats.weekdayTotals);
  check(`${tag} weekday bars length`, bars.length === 7, `${bars.length}`);
  check(`${tag} weekday bars normalised`, bars.every((bar) => bar.height >= 0 && bar.height <= 1 && bar.height === (barPeak === 0 ? 0 : bar.value / barPeak)), bars.map((bar) => bar.height.toFixed(2)).join(','));
  check(`${tag} weekday bars keep real values`, bars.every((bar, index) => bar.value === (stats.weekdayTotals[index] ?? 0)), bars.map((bar) => bar.value).join(','));

  const split = weekSegments(stats.weekdayTotals);
  const weekSum = stats.weekdayTotals.reduce((sum, value) => sum + value, 0);
  check(`${tag} week split reconciles`, split.weekend + split.weekday === weekSum && split.weekend === (stats.weekdayTotals[0] ?? 0) + (stats.weekdayTotals[6] ?? 0), `${split.weekend}+${split.weekday} vs ${weekSum}`);
  check(`${tag} week split share`, Math.abs(split.weekendShare - stats.weekendShare) < 1e-12, `${split.weekendShare} vs ${stats.weekendShare}`);

  const shares = shareRows(stats.topLanguages);
  const shareSum = shares.reduce((sum, row) => sum + row.share, 0);
  check(`${tag} language shares sum to one`, shares.length === 0 || Math.abs(shareSum - 1) < 1e-9, `${shareSum}`);
  check(`${tag} language shares keep real values`, shares.every((row, index) => row.value === (stats.topLanguages[index]?.value ?? -1)), shares.map((row) => row.value).join(','));

  const ranks = rankRows(stats.topRepos);
  check(`${tag} rank ladder peaks at one`, ranks.length === 0 || ranks[0]?.share === 1, ranks.map((row) => row.share.toFixed(2)).join(','));
  check(`${tag} rank ladder descends`, ranks.every((row, index) => index === 0 || row.value <= (ranks[index - 1]?.value ?? 0)), ranks.map((row) => row.value).join(','));

  const archetype = pickArchetype(wrap, stats);
  check(`${tag} archetype returned`, typeof archetype.id === 'string' && archetype.id.length > 0, archetype.id);
}

// Cross-handle calendar differs
const calendarOutputs = [];
for (const handle of handles) {
  const wrap = await fetchGitHubWrap(handle);
  calendarOutputs.push(calendarArt(wrap.daily));
}
check('calendar differs across handles', new Set(calendarOutputs.map((art) => art.paths.join('|'))).size === handles.length, `${calendarOutputs.length} handles`);

// Cache identity
const firstLoad = await fetchGitHubWrap('kentcdodds');
const secondLoad = await fetchGitHubWrap('kentcdodds');
check('cache returns the identical payload', firstLoad.fetchedAt === secondLoad.fetchedAt, firstLoad.fetchedAt);
check('identity survives the cache', firstLoad.displayName !== null && firstLoad.displayName.length > 0 && firstLoad.avatarUrl !== null, `${firstLoad.displayName} / avatar=${firstLoad.avatarUrl !== null}`);

// Contour determinism
const deterministic = contourPath('kentcdodds', new Date().getUTCFullYear(), 0);
check('contour deterministic', deterministic === contourPath('kentcdodds', new Date().getUTCFullYear(), 0), `${deterministic.length} bytes`);
check('contour varies by card', deterministic !== contourPath('kentcdodds', new Date().getUTCFullYear(), 1), 'card 0 differs from card 1');
check('contour varies by handle', deterministic !== contourPath('torvalds', new Date().getUTCFullYear(), 0), 'handle changes output');
check('contour is well formed', deterministic.startsWith('M') && deterministic.endsWith('Z') && !deterministic.includes('NaN') && deterministic.length > 500, `${deterministic.length} bytes, ${deterministic.split('M').length - 1} rings`);

// Colour system: the poster has no palette of its own. Satori has no DOM, so
// the share image cannot be measured the way the cards are; instead this proves
// the pairings from the same table, and proves the route cannot reintroduce its
// own colours.

const channel = (value: number): number => {
  const x = value / 255;
  return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number => {
  const digits = hex.replace('#', '');
  const parts = [0, 2, 4].map((offset) => Number.parseInt(digits.slice(offset, offset + 2), 16));
  const [r, g, b] = parts;
  return 0.2126 * channel(r ?? 0) + 0.7152 * channel(g ?? 0) + 0.0722 * channel(b ?? 0);
};

const contrast = (ink: string, ground: string): number => {
  const a = luminance(ink);
  const b = luminance(ground);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const posterPairs: Array<{ label: string; ink: keyof PosterPalette; ground: keyof PosterPalette; minimum: number }> = [
  { label: 'body / ground', ink: 'text', ground: 'ground', minimum: 4.5 },
  { label: 'meta / ground', ink: 'muted', ground: 'ground', minimum: 4.5 },
  { label: 'figure / ground', ink: 'figure', ground: 'ground', minimum: 3 },
  { label: 'body / tile', ink: 'text', ground: 'tile', minimum: 4.5 },
  { label: 'meta / tile', ink: 'muted', ground: 'tile', minimum: 4.5 },
  { label: 'stamp ink / stamp', ink: 'stampText', ground: 'stamp', minimum: 4.5 },
];

for (const handle of ['kentcdodds', 'torvalds', 'sindresorhus']) {
  for (const cardIndex of [0, 1, 2, 3, 4]) {
    const palette = posterPaletteFor(handle, new Date().getUTCFullYear(), cardIndex);
    for (const pair of posterPairs) {
      const value = contrast(palette[pair.ink], palette[pair.ground]);
      check(`${handle} card ${cardIndex} poster ${pair.label}`, value >= pair.minimum, `${value.toFixed(2)}, needs ${pair.minimum}`);
    }
  }
}

const colourways = [0, 1, 2, 3, 4].map((cardIndex) => posterPaletteFor('kentcdodds', new Date().getUTCFullYear(), cardIndex));
check('poster wears every colourway across a story', new Set(colourways.map((palette) => palette.ground)).size === cardThemes.length, `${new Set(colourways.map((palette) => palette.ground)).size} of ${cardThemes.length}`);

const shareRouteSource = readFileSync(new URL('../app/api/share/github/[handle]/route.tsx', import.meta.url), 'utf8');
check('share route holds no hex of its own', !/#[0-9a-f]{3,8}\b/i.test(shareRouteSource), `matches: ${shareRouteSource.match(/#[0-9a-f]{3,8}\b/gi)?.join(' ') ?? 'none'}`);

// formatCount
check('formatCount groups thousands', formatCount(5047) === '5,047', formatCount(5047));
check('formatCount keeps small values exact', formatCount(8) === '8' && formatCount(0) === '0', `${formatCount(8)} / ${formatCount(0)}`);
check('formatCount is locale independent', formatCount(1234567) === '1,234,567', formatCount(1234567));
check('pluralCount uses the singular for one', pluralCount(1, 'day') === '1 day', pluralCount(1, 'day'));
check('pluralCount uses the plural for other counts', pluralCount(0, 'day') === '0 days' && pluralCount(2, 'day') === '2 days', `${pluralCount(0, 'day')} / ${pluralCount(2, 'day')}`);
check('pluralCount agrees with the printed digits', pluralCount(1500, 'active day') === '1,500 active days', pluralCount(1500, 'active day'));
check('pluralCount follows rounding', pluralCount(1.4, 'day') === '1 day', pluralCount(1.4, 'day'));

async function expectError(handle: string, code: WrapErrorCode, label: string): Promise<void> {
  try {
    await fetchGitHubWrap(handle);
    check(label, false, `expected ${code}, got success`);
  } catch (error) {
    if (error instanceof WrapError) {
      check(label, error.code === code, `got ${error.code}, expected ${code}`);
      return;
    }
    const name = error instanceof Error ? error.name : typeof error;
    const message = error instanceof Error ? error.message : String(error);
    check(label, false, `threw ${name}: ${message}`);
  }
}

await expectError('no_such_user_zzz_devwrap', 'NOT_FOUND', 'unknown login → NOT_FOUND');

const realToken = process.env.GITHUB_TOKEN;
try {
  process.env.GITHUB_TOKEN = 'ghp_invalid_token_zzz';
  await expectError('definitely_not_cached_xyz_789', 'UPSTREAM_UNAVAILABLE', 'invalid token → UPSTREAM_UNAVAILABLE');
} finally {
  if (realToken === undefined) delete process.env.GITHUB_TOKEN;
  else process.env.GITHUB_TOKEN = realToken;
}

console.log(`\n${checks - failures.length}/${checks} checks passed`);
if (failures.length > 0) {
  console.error('\nFAILURES:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log('ALL PASS');
