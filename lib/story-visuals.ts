import type { TopItem } from '@/lib/providers/types';

/**
 * Geometry for the per-metric graphics. Pure and deterministic: every height
 * and share below is a ratio of a number that is already printed on the same
 * card, so a graphic can never add a claim the text does not make. Heights are
 * normalised 0..1; a zero maximum yields 0 rather than a division by zero.
 */

export const WEEKDAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export interface VisualBar {
  label: string;
  value: number;
  /** 0..1, relative to the biggest value in the set. */
  height: number;
}

function ratio(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.min(1, value / max);
}

/** One bar per weekday, Monday's peak at height 1. */
export function weekdayBars(totals: number[]): VisualBar[] {
  const max = totals.reduce((highest, value) => Math.max(highest, value), 0);
  return WEEKDAY_LABELS.map((label, index) => {
    const value = totals[index] ?? 0;
    return { label, value, height: ratio(value, max) };
  });
}

export interface WeekSplit {
  weekend: number;
  weekday: number;
  /** 0..1 share of the week's total that landed on Saturday or Sunday. */
  weekendShare: number;
}

/** Sat+Sun against Mon..Fri. The share is computed from the buckets, not copied. */
export function weekSegments(totals: number[]): WeekSplit {
  const weekend = (totals[0] ?? 0) + (totals[6] ?? 0);
  const total = totals.reduce((sum, value) => sum + value, 0);
  const weekday = total - weekend;
  return { weekend, weekday, weekendShare: total === 0 ? 0 : weekend / total };
}

export interface ShareRow {
  label: string;
  value: number;
  /** 0..1 share of the summed values. */
  share: number;
}

/** Shares of a ranked list, for the stacked bar. Sums to 1 when the list is non-empty. */
export function shareRows(items: TopItem[]): ShareRow[] {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  return items.map((item) => ({ label: item.label, value: item.value, share: total === 0 ? 0 : item.value / total }));
}

/** Bars normalised against the leading item, for the rank ladder. */
export function rankRows(items: TopItem[]): ShareRow[] {
  const max = items.reduce((highest, item) => Math.max(highest, item.value), 0);
  return items.map((item) => ({ label: item.label, value: item.value, share: ratio(item.value, max) }));
}
