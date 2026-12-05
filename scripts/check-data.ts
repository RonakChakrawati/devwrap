import { contourPath } from '@/lib/contour';
import { formatCount } from '@/lib/format';
import { fetchGitHubWrap } from '@/lib/providers/github';
import { pickArchetype } from '@/lib/archetypes';
import { deriveStoryStats } from '@/lib/story';
import { buildCards } from '@/lib/story-cards';
import { calendarArt } from '@/lib/calendar-grid';
import { rankRows, shareRows, weekSegments, weekdayBars } from '@/lib/story-visuals';
import { WrapError, type WrapErrorCode } from '@/lib/providers/types';

const failures: string[] = [];
let checks = 0;

function check(label: string, ok: boolean, detail: string): void {
  checks += 1;
  if (!ok) failures.push(`${label} — ${detail}`);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${detail}`);
}

interface Fixture {
  handle: string;
  year: number;
  days: number;
  repoCount: number;
  totals: Record<string, number>;
  topRepos: { label: string; value: number }[];
  derived: {
    activeDays: number;
    longestStreak: number;
    firstActiveDay: string;
    peakDay: string;
    weekendShare: number;
    weekdayTotals?: number[];
    archetype: string;
  };
}

const fixtures: Fixture[] = [
  {
    handle: 'kentcdodds', year: 2025, days: 365, repoCount: 3,
    totals: { contributions: 5047, commits: 4421, pulls: 151, reviews: 274, issues: 112, newRepos: 23, private: 38 },
    topRepos: [
      { label: 'epicweb-dev/epicshop', value: 370 },
      { label: 'epicweb-dev/mcp-fundamentals', value: 264 },
      { label: 'epicweb-dev/advanced-mcp-features', value: 189 },
    ],
    derived: {
      activeDays: 281, longestStreak: 20, firstActiveDay: '2025-01-02', peakDay: '2025-09-24=262',
      weekendShare: 0.095, weekdayTotals: [132, 1044, 776, 800, 969, 977, 349], archetype: 'the-closer',
    },
  },
  {
    handle: 'torvalds', year: 2024, days: 366, repoCount: 1,
    totals: { contributions: 2892, commits: 2888, pulls: 3, reviews: 1, issues: 0, newRepos: 0, private: 0 },
    topRepos: [{ label: 'torvalds/linux', value: 2888 }],
    derived: {
      activeDays: 343, longestStreak: 80, firstActiveDay: '2024-01-03', peakDay: '2024-07-15=55',
      weekendShare: 0.226, archetype: 'the-machine',
    },
  },
  {
    handle: 'torvalds', year: 2007, days: 365, repoCount: 1,
    totals: { contributions: 8, commits: 8, pulls: 0, reviews: 0, issues: 0, newRepos: 0, private: 0 },
    topRepos: [{ label: 'torvalds/linux', value: 8 }],
    derived: {
      activeDays: 4, longestStreak: 1, firstActiveDay: '2007-06-18', peakDay: '2007-09-04=5',
      weekendShare: 0, archetype: 'the-beginning',
    },
  },
];

for (const fixture of fixtures) {
  const tag = `${fixture.handle} ${fixture.year}`;
  const wrap = await fetchGitHubWrap(fixture.handle, fixture.year);
  const stats = deriveStoryStats(wrap);
  const cards = buildCards(wrap, stats);

  check(`${tag} day count`, wrap.daily.length === fixture.days, `${wrap.daily.length} days, expected ${fixture.days}`);

  const sum = wrap.daily.reduce((total, day) => total + day.count, 0);
  check(`${tag} daily sum`, sum === wrap.totals.contributions, `sum=${sum}, total=${wrap.totals.contributions}`);

  for (const [metric, expected] of Object.entries(fixture.totals)) {
    check(`${tag} ${metric}`, wrap.totals[metric] === expected, `${wrap.totals[metric]} vs expected ${expected}`);
  }

  const coverageKeys = Object.keys(wrap.metricCoverage).sort().join(',');
  const totalKeys = Object.keys(wrap.totals).sort().join(',');
  check(`${tag} coverage keys match totals keys`, coverageKeys === totalKeys, coverageKeys);

  const repos = wrap.topItems.repos ?? [];
  check(`${tag} repo count`, repos.length === fixture.repoCount, `${repos.length}, expected ${fixture.repoCount}`);

  fixture.topRepos.forEach((expected, index) => {
    const actual = repos[index];
    check(
      `${tag} topRepo[${index}]`,
      actual?.label === expected.label && actual?.value === expected.value,
      `${actual?.label ?? 'none'}=${actual?.value ?? 'n/a'} vs ${expected.label}=${expected.value}`,
    );
  });

  const { derived } = fixture;
  check(`${tag} activeDays`, stats.activeDays === derived.activeDays, `${stats.activeDays} vs ${derived.activeDays}`);
  check(`${tag} longestStreak`, stats.longestStreak === derived.longestStreak, `${stats.longestStreak} vs ${derived.longestStreak}`);
  check(`${tag} firstActiveDay`, stats.firstActiveDay === derived.firstActiveDay, `${stats.firstActiveDay} vs ${derived.firstActiveDay}`);

  const peak = stats.peakDay ? `${stats.peakDay.date}=${stats.peakDay.count}` : 'none';
  check(`${tag} peakDay`, peak === derived.peakDay, `${peak} vs ${derived.peakDay}`);

  const share = Math.round(stats.weekendShare * 1000) / 1000;
  check(`${tag} weekendShare`, share === derived.weekendShare, `${share} vs ${derived.weekendShare}`);

  if (derived.weekdayTotals) {
    const actual = JSON.stringify(stats.weekdayTotals);
    const expected = JSON.stringify(derived.weekdayTotals);
    check(`${tag} weekdayTotals`, actual === expected, `${actual} vs ${expected}`);
  }

  const weekdaySum = stats.weekdayTotals.reduce((total, value) => total + value, 0);
  check(`${tag} weekdayTotals recharge total`, weekdaySum === wrap.totals.contributions, `${weekdaySum} vs ${wrap.totals.contributions}`);
  check(`${tag} weekdayTotals length`, stats.weekdayTotals.length === 7, `${stats.weekdayTotals.length}`);

  const monthSum = stats.monthTotals.reduce((total, bucket) => total + bucket.count, 0);
  check(`${tag} monthTotals reconcile`, monthSum === wrap.totals.contributions, `${monthSum} vs ${wrap.totals.contributions}`);

  const archetype = pickArchetype(wrap, stats);
  check(`${tag} archetype`, archetype.id === derived.archetype, `${archetype.id} (${archetype.title}) vs ${derived.archetype}`);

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
  check(`${tag} calendar fixture dimensions`, cards.filter((card) => card.layout === 'field').every((card) => card.calendar?.rows === 14), 'all field cards have 14 rows');

  const expectedLayouts: Record<string, string> = {
    'first-commit': 'monument', archetype: 'index', contributions: 'field', rhythm: 'field',
    streak: 'monument', languages: 'split', repos: 'split', beyond: 'grid', week: 'field', share: 'index',
  };
  check(`${tag} layout map is exact`, cards.every((card) => card.layout === expectedLayouts[card.kind]), cards.map((card) => `${card.kind}:${card.layout}`).join(' '));
  check(`${tag} accent cycles after drops`, cards.every((card, index) => card.accentIndex === index % 5 && card.accent === `var(--accent-${(index % 5) + 1})`), cards.map((card) => card.accentIndex).join(','));
  check(`${tag} every fourth card is ink`, cards.every((card, index) => card.invert === (index % 4 === 3)), cards.map((card) => (card.invert ? 'I' : 'c')).join(''));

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
}

const calendarOutputs = [];
for (const fixture of fixtures) {
  const wrap = await fetchGitHubWrap(fixture.handle, fixture.year);
  calendarOutputs.push(calendarArt(wrap.daily));
}
check('calendar differs across fixtures', new Set(calendarOutputs.map((art) => art.paths.join('|'))).size === fixtures.length, `${calendarOutputs.length} fixtures`);
const leapArt = calendarArt([
  { date: '2028-01-01', count: 1 },
  { date: '2028-12-31', count: 1 },
]);
const lastDayPath = leapArt.paths[0] ?? '';
check('2028 final day retained', leapArt.weeks === 54 && leapArt.cells === 2 && leapArt.columns === 27 && leapArt.rows === 14 && lastDayPath.includes('M26.12 7.12'), `${leapArt.columns}x${leapArt.rows}, ${leapArt.weeks} weeks, ${leapArt.cells} cells`);

const firstLoad = await fetchGitHubWrap('kentcdodds', 2025);
const secondLoad = await fetchGitHubWrap('kentcdodds', 2025);
check('cache returns the identical payload', firstLoad.fetchedAt === secondLoad.fetchedAt, firstLoad.fetchedAt);
check('identity survives the cache', firstLoad.displayName !== null && firstLoad.displayName.length > 0 && firstLoad.avatarUrl !== null, `${firstLoad.displayName} / avatar=${firstLoad.avatarUrl !== null}`);

const deterministic = contourPath('kentcdodds', 2025, 0);
check('contour deterministic', deterministic === contourPath('kentcdodds', 2025, 0), `${deterministic.length} bytes`);
check('contour varies by card', deterministic !== contourPath('kentcdodds', 2025, 1), 'card 0 differs from card 1');
check('contour varies by handle', deterministic !== contourPath('torvalds', 2025, 0), 'handle changes output');
check('contour is well formed', deterministic.startsWith('M') && deterministic.endsWith('Z') && !deterministic.includes('NaN') && deterministic.length > 500, `${deterministic.length} bytes, ${deterministic.split('M').length - 1} rings`);

check('formatCount groups thousands', formatCount(5047) === '5,047', formatCount(5047));
check('formatCount keeps small values exact', formatCount(8) === '8' && formatCount(0) === '0', `${formatCount(8)} / ${formatCount(0)}`);
check('formatCount is locale independent', formatCount(1234567) === '1,234,567', formatCount(1234567));

async function expectError(handle: string, year: number, code: WrapErrorCode, label: string): Promise<void> {
  try {
    await fetchGitHubWrap(handle, year);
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

await expectError('torvalds', 2006, 'INSUFFICIENT_DATA', 'torvalds 2006 → INSUFFICIENT_DATA');
await expectError('no_such_user_zzz_devwrap', 2024, 'NOT_FOUND', 'unknown login → NOT_FOUND');

const realToken = process.env.GITHUB_TOKEN;
try {
  process.env.GITHUB_TOKEN = 'ghp_invalid_token_zzz';
  await expectError('torvalds', 2019, 'UPSTREAM_UNAVAILABLE', 'invalid token → UPSTREAM_UNAVAILABLE');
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
