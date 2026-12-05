import { contourPath } from '@/lib/contour';
import { calendarArt } from '@/lib/calendar-grid';
import { pickArchetype, type Archetype } from '@/lib/archetypes';
import { deriveStoryStats, type StoryStats } from '@/lib/story';
import type { PlatformWrap } from '@/lib/providers/types';

export type CardKind =
  | 'first-commit'
  | 'archetype'
  | 'contributions'
  | 'rhythm'
  | 'streak'
  | 'languages'
  | 'repos'
  | 'beyond'
  | 'week'
  | 'share';

export interface CardSpec {
  kind: CardKind;
  layout: 'monument' | 'split' | 'field' | 'grid' | 'index';
  label: string;
  /** A CSS custom-property reference, e.g. `var(--accent-3)`. Never a literal colour. */
  accent: string;
  /** 0–4, the accent position. The share image maps it to hex; the DOM maps it to `accent`. */
  accentIndex: number;
  invert: boolean;
  /** Precomputed so the server, the client and the share image agree byte for byte. */
  contour: string;
  calendar: { paths: string[]; columns: number; rows: number; cells: number } | null;
}

interface Candidate {
  kind: CardKind;
  label: string;
  include: boolean;
}

const layoutByKind: Record<CardKind, CardSpec['layout']> = {
  'first-commit': 'monument', archetype: 'index', contributions: 'field', rhythm: 'field',
  streak: 'monument', languages: 'split', repos: 'split', beyond: 'grid', week: 'field', share: 'index',
};

/**
 * A card is only included when its data can be stated honestly. A card whose
 * source is empty is dropped rather than rendered as a zero.
 */
export function buildCards(wrap: PlatformWrap, stats: StoryStats): CardSpec[] {
  const total = wrap.totals.contributions ?? 0;
  const beyondTotal = stats.beyondCommits.reduce((sum, item) => sum + item.value, 0);

  const candidates: Candidate[] = [
    { kind: 'first-commit', label: 'First activity', include: stats.firstActiveDay !== null },
    { kind: 'archetype', label: 'Dev status', include: stats.activeDays > 0 },
    { kind: 'contributions', label: 'Total contributions', include: total > 0 },
    { kind: 'rhythm', label: 'Your rhythm', include: total > 0 },
    { kind: 'streak', label: 'Longest streak', include: stats.longestStreak > 0 },
    { kind: 'languages', label: 'Top languages', include: stats.topLanguages.length > 0 },
    { kind: 'repos', label: 'Top repos', include: stats.topRepos.length > 0 },
    { kind: 'beyond', label: 'Beyond commits', include: beyondTotal > 0 },
    { kind: 'week', label: 'Your week', include: total > 0 },
    { kind: 'share', label: 'Share', include: true },
  ];

  return candidates
    .filter((candidate) => candidate.include)
    .map((candidate, index) => ({
      kind: candidate.kind,
      layout: layoutByKind[candidate.kind],
      label: candidate.label,
      // Accent and inversion are assigned after drops, so the rhythm stays continuous.
      accentIndex: index % 5,
      accent: `var(--accent-${(index % 5) + 1})`,
      invert: index % 4 === 3,
      contour: contourPath(wrap.handle, wrap.year, index),
      calendar: layoutByKind[candidate.kind] === 'field' ? calendarArt(wrap.daily) : null,
    }));
}

/**
 * Everything the client story needs, and nothing else.
 *
 * `PlatformWrap` carries the full 365/366-day array. Deriving the view on the
 * server keeps that array out of the client bundle while the numbers stay
 * identical to the ones the gate verified.
 */
export interface StoryView {
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
  year: number;
  period: { start: string; end: string };
  total: number;
  privateCount: number;
  stats: StoryStats;
  archetype: Archetype;
  cards: CardSpec[];
}

export function buildStoryView(wrap: PlatformWrap): StoryView {
  const stats = deriveStoryStats(wrap);

  return {
    handle: wrap.handle,
    displayName: wrap.displayName,
    avatarUrl: wrap.avatarUrl,
    year: wrap.year,
    period: wrap.period,
    total: wrap.totals.contributions ?? 0,
    privateCount: stats.privateCount,
    stats,
    archetype: pickArchetype(wrap, stats),
    cards: buildCards(wrap, stats),
  };
}
