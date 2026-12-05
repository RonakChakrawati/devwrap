import { formatCount } from '@/lib/format';
import type { TopItem } from '@/lib/providers/types';
import { rankRows, shareRows, weekSegments, weekdayBars } from '@/lib/story-visuals';

/**
 * Per-metric graphics. Every shape is derived from the number printed beside
 * it and is marked `aria-hidden`, so a screen reader gets the figure and the
 * sentence once, not a second encoding of the same fact.
 *
 * All graphics use the single green figure token set by `Card`, keeping the
 * interface achromatic while the developer's measurements carry the detail.
 */

const DIM_OPACITY = 0.26;

export function WeekdayBars({ totals }: { totals: number[] }) {
  const bars = weekdayBars(totals);
  const peak = bars.reduce((highest, bar) => (bar.height > highest ? bar.height : highest), 0);

  return (
    <div className="card-reveal card-reveal-2 mt-7 flex h-[72px] items-end gap-2 story:mt-[calc(28*var(--card-unit))] story:h-[calc(68*var(--card-unit))] story:gap-[calc(8*var(--card-unit))]" aria-hidden="true">
      {bars.map((bar) => (
        <div key={bar.label} className="flex h-full flex-1 flex-col justify-end">
          <div
            className="w-full"
            style={{
              height: `${bar.height * 100}%`,
              backgroundColor: 'var(--card-figure)',
              opacity: bar.height > 0 && bar.height === peak ? 1 : DIM_OPACITY,
            }}
          />
        </div>
      ))}
    </div>
  );
}

export function WeekSplitBar({ totals }: { totals: number[] }) {
  const split = weekSegments(totals);

  return (
    <div className="card-reveal card-reveal-2 mt-8 story:mt-[calc(32*var(--card-unit))]" aria-hidden="true">
      {/* Widths are shares of the same total and sum to 100%, so the bar is a
          true proportion of the weekend/weekday split, not an approximation. */}
      <div className="flex h-4 w-full story:h-[calc(16*var(--card-unit))]">
        <div style={{ width: `${split.weekendShare * 100}%`, backgroundColor: 'var(--card-figure)' }} />
        <div
          style={{
            width: `${(1 - split.weekendShare) * 100}%`,
            backgroundColor: 'var(--card-figure)',
            opacity: DIM_OPACITY,
          }}
        />
      </div>
    </div>
  );
}

export function LanguageBar({ items }: { items: TopItem[] }) {
  const rows = shareRows(items);

  return (
    <div className="card-reveal card-reveal-2 mt-7 flex h-6 w-full story:mt-[calc(28*var(--card-unit))] story:h-[calc(24*var(--card-unit))]" aria-hidden="true">
      {rows.map((row, index) => (
        <div
          key={row.label}
          style={{
            width: `${row.share * 100}%`,
            backgroundColor: 'var(--card-figure)',
            opacity: Math.max(0.18, 0.92 - index * 0.22),
            // A hairline of ground separates the segments without adding width,
            // so the proportions stay exact.
            borderRight: index === rows.length - 1 ? undefined : '2px solid var(--card-ground)',
          }}
        />
      ))}
    </div>
  );
}

export function RankLadder({ items }: { items: TopItem[] }) {
  const rows = rankRows(items);

  return (
    <div className="mt-6 flex flex-col gap-3 story:mt-[calc(24*var(--card-unit))] story:gap-[calc(12*var(--card-unit))]" aria-hidden="true">
      {rows.map((row, index) => (
        <div key={row.label} className="flex items-center gap-3 story:gap-[calc(12*var(--card-unit))]">
          <div
            className="h-[6px] w-[38%] shrink-0 story:h-[calc(6*var(--card-unit))]"
            style={{ backgroundColor: 'color-mix(in srgb, var(--card-figure) 16%, transparent)' }}
          >
            <div
              className="h-full"
              style={{
                width: `${row.share * 100}%`,
                backgroundColor: 'var(--card-figure)',
                opacity: index === 0 ? 1 : 0.45,
              }}
            />
          </div>
          <span className="font-mono-ui truncate text-[10px] uppercase tracking-[0.14em] story:text-[calc(10*var(--card-unit))]">
            {row.label} · {formatCount(row.value)}
          </span>
        </div>
      ))}
    </div>
  );
}
