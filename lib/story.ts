import type { PlatformWrap, TopItem } from '@/lib/providers/types';

export interface StoryStats {
  activeDays: number;
  longestStreak: number;
  firstActiveDay: string | null;
  peakDay: { date: string; count: number } | null;
  /** Contributions per weekday. Index 0 is Sunday, matching Date#getUTCDay. */
  weekdayTotals: number[];
  /** Share of contributions that fell on Saturday or Sunday, 0..1. 0 when total is 0. */
  weekendShare: number;
  /** Month buckets, 1..12. */
  monthTotals: { month: number; count: number }[];
  topRepos: TopItem[];
  topLanguages: TopItem[];
  /**
   * Four independent counters. Never implied to sum to the headline total:
   * for accounts with private contributions the categories do not reconcile.
   */
  beyondCommits: { label: string; value: number }[];
  /** Copied verbatim from totals.private. Never derived from other counters. */
  privateCount: number;
}

const WEEKEND_DAYS = new Set([0, 6]);

export function deriveStoryStats(wrap: PlatformWrap): StoryStats {
  const days = [...wrap.daily].sort((a, b) => a.date.localeCompare(b.date));

  let activeDays = 0;
  let longestStreak = 0;
  let run = 0;
  let peak: { date: string; count: number } | null = null;
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  const monthTotals = Array.from({ length: 12 }, (_, index) => ({ month: index + 1, count: 0 }));
  let total = 0;
  let weekendTotal = 0;
  let firstActiveDay: string | null = null;

  for (const day of days) {
    if (day.count > 0) {
      activeDays += 1;
      run += 1;
      if (run > longestStreak) longestStreak = run;
      if (firstActiveDay === null) firstActiveDay = day.date;
    } else {
      run = 0;
    }

    // Strictly greater: the first day wins a tie, so the result is deterministic.
    if (peak === null || day.count > peak.count) peak = { date: day.date, count: day.count };

    total += day.count;

    const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
    weekdayTotals[weekday] = (weekdayTotals[weekday] ?? 0) + day.count;
    if (WEEKEND_DAYS.has(weekday)) weekendTotal += day.count;

    const month = Number(day.date.slice(5, 7));
    const bucket = monthTotals[month - 1];
    if (bucket) bucket.count += day.count;
  }

  return {
    activeDays,
    longestStreak,
    firstActiveDay,
    peakDay: peak,
    weekdayTotals,
    weekendShare: total === 0 ? 0 : weekendTotal / total,
    monthTotals,
    topRepos: wrap.topItems.repos ?? [],
    topLanguages: wrap.topItems.languages ?? [],
    beyondCommits: [
      { label: 'Pull requests', value: wrap.totals.pulls ?? 0 },
      { label: 'Reviews', value: wrap.totals.reviews ?? 0 },
      { label: 'Issues', value: wrap.totals.issues ?? 0 },
      { label: 'New repos', value: wrap.totals.newRepos ?? 0 },
    ],
    privateCount: wrap.totals.private ?? 0,
  };
}
