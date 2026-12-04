export type Platform = 'github' | 'leetcode';
export type Coverage = 'full-year' | 'year-to-date' | 'all-time-only';

export type WrapErrorCode =
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'UPSTREAM_UNAVAILABLE'
  | 'INSUFFICIENT_DATA'
  | 'PARSE_ERROR';

export class WrapError extends Error {
  constructor(
    public code: WrapErrorCode,
    message: string,
    public provider?: Platform,
    public status?: number,
    public cause?: unknown,
  ) {
    super(message);
    this.name = 'WrapError';
  }
}

export interface ActivityDay {
  date: string;
  count: number;
}

export interface TopItem {
  label: string;
  value: number;
  meta?: string;
}

export interface PlatformWrap {
  platform: Platform;
  handle: string;
  year: number;
  displayName: string | null;
  avatarUrl: string | null;
  metricCoverage: Record<string, Coverage>;
  // GitHub's contributionYears field is an unreliable availability hint.
  contributionYearsHint?: number[];
  fetchedAt: string;
  activityUnit: string;
  totals: Record<string, number>;
  daily: ActivityDay[];
  contestArc?: {
    attended: number;
    start: number;
    peak: number;
    current: number;
    bestRankPct?: number;
    coverage: Coverage;
  };
  topItems: {
    repos?: TopItem[];
    languages?: TopItem[];
    topics?: TopItem[];
  };
  archetype?: { id: string; title: string; line: string };
  warnings: string[];
}

export interface Provider {
  readonly platform: Platform;
  fetchWrap(handle: string, year: number): Promise<PlatformWrap>;
}
