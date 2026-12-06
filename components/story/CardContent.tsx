import type { ReactNode } from 'react';
import { formatCount, pluralCount } from '@/lib/format';
import type { CardSpec, StoryView } from '@/lib/story-cards';
import { CardNumber } from './CardNumber';
import { RankLadder, WeekdayBars, WeekSplitBar } from './CardArt';
import { SaveShareCard } from './SaveShareCard';

interface CardContentProps {
  spec: CardSpec;
  view: StoryView;
  active: boolean;
}

function MetaRow({ children }: { children: ReactNode }) {
  return (
    <div
      className="card-reveal card-reveal-3 mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono-ui text-[10px] uppercase tracking-[0.18em] story:mt-[calc(26*var(--card-unit))] story:gap-x-[calc(16*var(--card-unit))] story:gap-y-[calc(8*var(--card-unit))] story:text-[calc(10*var(--card-unit))]"
      style={{ color: 'var(--card-dim)' }}
    >
      {children}
    </div>
  );
}

/**
 * Numeral sizing is container-relative, so the same component is correct in a
 * full-width card and in a half-width split column. The `@container` wrapper
 * must stay here and never on an ancestor of the share link: container-type
 * opens a stacking context, which would trap the link's z-20 under the story's
 * tap zones.
 */
function Figure({ value, active }: { value: number; active: boolean }) {
  return (
    <div className="@container">
      <CardNumber value={value} active={active} />
    </div>
  );
}

function posterCountSize(value: number): string {
  const length = formatCount(value).length;
  if (length <= 3) return 'min(36cqi, 8vh)';
  if (length === 4) return 'min(31cqi, 8vh)';
  if (length === 5) return 'min(27cqi, 8vh)';
  if (length === 6) return 'min(22cqi, 8vh)';
  return 'min(18cqi, 8vh)';
}

/**
 * Every card renders from derived data. The final branch is a defensive
 * fallback: if a card ever reaches here with an unknown kind, it shows a dash
 * and no figure rather than a zero.
 */
export function CardContent({ spec, view, active }: CardContentProps) {
  if (spec.kind === 'first-commit') {
    const day = view.stats.firstActiveDay;
    if (day) {
      const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      const [yearLabel, m, d] = day.split('-');
      const monthLabel = MONTHS[Number(m) - 1] ?? '';
      const dayLabel = d ?? '';
      return (
        <div className="relative">
          <div className="card-reveal flex items-center justify-between gap-3">
            <span className="border-2 border-[var(--card-text)] bg-[var(--card-figure)] px-2.5 py-1.5 font-mono-ui text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--card-accent-text)] story:px-[calc(10*var(--card-unit))] story:py-[calc(6*var(--card-unit))] story:text-[calc(9*var(--card-unit))]">
              Rolling 365 days
            </span>
            <span className="font-mono-ui text-[11px] font-bold tabular-nums tracking-[0.12em] story:text-[calc(11*var(--card-unit))]">
              {yearLabel ?? ''}
            </span>
          </div>
          <div className="@container relative mt-4 flex items-end justify-between gap-3 border-y-2 border-[var(--card-text)] bg-[var(--card-tile)] px-3 py-4 story:mt-[calc(16*var(--card-unit))] story:px-[calc(12*var(--card-unit))] story:py-[calc(16*var(--card-unit))]">
            <div className="min-w-0">
              <span className="mb-2 block font-mono-ui text-[9px] font-bold uppercase tracking-[0.2em] story:mb-[calc(8*var(--card-unit))] story:text-[calc(9*var(--card-unit))]">
                First activity
              </span>
              <span
                className="card-display-type block whitespace-nowrap font-black"
                style={{
                  fontFamily: 'var(--font-geist), sans-serif',
                  fontWeight: 900,
                  letterSpacing: '-0.07em',
                  lineHeight: 0.78,
                  fontSize: 'min(52cqi, 38vh, var(--numeral-max))',
                  color: 'var(--card-figure)',
                }}
              >
                {dayLabel}
              </span>
            </div>
            <div className="mb-1 flex shrink-0 -rotate-2 flex-col border-2 border-[var(--card-text)] bg-[var(--card-register)] px-3 py-2 text-[var(--card-register-text)] story:px-[calc(12*var(--card-unit))] story:py-[calc(8*var(--card-unit))]">
              <span className="font-mono-ui text-[10px] font-bold uppercase tracking-[0.16em] story:text-[calc(10*var(--card-unit))]">
                {monthLabel}
              </span>
              <span className="font-mono-ui text-[9px] font-bold tabular-nums tracking-[0.12em] story:text-[calc(9*var(--card-unit))]">
                {yearLabel ?? ''}
              </span>
            </div>
          </div>
          <p className="card-reveal card-reveal-2 mt-5 max-w-[32ch] text-[17px] leading-[1.35] story:mt-[calc(20*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
            Your first contribution of the last 365 days.
          </p>
          <MetaRow>
            <span>{pluralCount(view.stats.activeDays, 'active day')} · last 365 days</span>
          </MetaRow>
        </div>
      );
    }
  }

  if (spec.kind === 'archetype') {
    return (
      <div>
        <h2 className="card-display-type card-reveal max-w-[18ch] text-balance text-[clamp(28px,4.5vw,40px)] font-black leading-[0.92] tracking-[-0.04em] story:text-[calc(40*var(--card-unit))]" style={{ color: 'var(--card-figure)' }}>
          {view.archetype.title}
        </h2>
        <p className="card-reveal card-reveal-2 mt-7 max-w-[30ch] text-[17px] leading-[1.4] story:mt-[calc(28*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
          {view.archetype.line}
        </p>
        <MetaRow>
          <span>One status, picked by a fixed rule table</span>
        </MetaRow>
      </div>
    );
  }

  if (spec.kind === 'streak') {
    return (
      <div>
        <Figure value={view.stats.longestStreak} active={active} />
        <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
          {pluralCount(view.stats.longestStreak, 'day')} in a row without breaking the chain.
        </p>
        <MetaRow>
          <span>of {pluralCount(view.stats.activeDays, 'active day')}</span>
        </MetaRow>
      </div>
    );
  }

  if (spec.kind === 'repos') {
    const top = view.stats.topRepos[0];
    if (top) {
      const others = view.stats.topRepos.slice(1);
      return (
        <div>
          <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-4 story:gap-[calc(16*var(--card-unit))]">
            <div className="@container min-w-0">
              <CardNumber value={top.value} active={active} />
              <span className="mt-3 block font-mono-ui text-[9px] font-bold uppercase tracking-[0.15em] story:mt-[calc(12*var(--card-unit))] story:text-[calc(9*var(--card-unit))]">
                Top repo commits
              </span>
            </div>
            <div className="min-w-0 border-l-2 border-[var(--card-text)] pl-3 story:pl-[calc(12*var(--card-unit))]">
              <p className="card-reveal card-reveal-2 break-words font-mono-ui text-[13px] font-bold uppercase leading-[1.2] tracking-[0.06em] story:text-[calc(13*var(--card-unit))]">
                <span className="box-decoration-clone border-2 border-[var(--card-text)] bg-[var(--card-figure)] px-2 py-1 text-[var(--card-accent-text)]">
                  {top.label}
                </span>
              </p>
              {others.length > 0 ? <RankLadder items={others} /> : null}
              <MetaRow>
                <span>{others.length > 0 ? 'Ranked by commits, last 365 days' : 'Only repo with commits'}</span>
              </MetaRow>
            </div>
          </div>
        </div>
      );
    }
  }

  if (spec.kind === 'languages') {
    const top = view.stats.topLanguages[0];
    if (top) {
      const others = view.stats.topLanguages.slice(1);
      return (
        <div className="@container min-w-0">
          <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] border-y-2 border-[var(--card-text)]">
            <div className="flex min-w-0 flex-col justify-between border-r-2 border-[var(--card-text)] bg-[var(--card-tile)] p-3 story:p-[calc(12*var(--card-unit))]">
              <div>
                <span className="block font-mono-ui text-[9px] font-bold uppercase leading-[1.2] tracking-[0.16em] story:text-[calc(9*var(--card-unit))]">
                  Leads by repo language
                </span>
                <p
                  className="card-display-type mt-3 break-words font-black uppercase leading-[0.86] tracking-[-0.05em] story:mt-[calc(12*var(--card-unit))]"
                  style={{
                    fontFamily: 'var(--font-geist), sans-serif',
                    fontSize: 'min(8cqi, 36px)',
                    color: 'var(--card-figure)',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {top.label}
                </p>
              </div>
              <div className="@container mt-5 story:mt-[calc(20*var(--card-unit))]">
                <CardNumber value={top.value} active={active} />
              </div>
            </div>
            <div className="flex min-w-0 flex-col justify-center px-2.5 story:px-[calc(10*var(--card-unit))]">
              {others.length > 0 ? (
                others.map((language, index) => (
                  <div key={language.label} className={`border-b-2 border-[var(--card-text)] py-2 last:border-b-0 story:py-[calc(8*var(--card-unit))] ${index % 2 === 0 ? 'bg-[var(--card-ground)]' : ''}`}>
                    <span className="block truncate font-mono-ui text-[9px] font-bold uppercase tracking-[0.1em] story:text-[calc(9*var(--card-unit))]">
                      {language.label}
                    </span>
                    <span className="mt-1 block font-mono-ui text-[12px] font-bold tabular-nums tracking-[-0.03em] story:mt-[calc(4*var(--card-unit))] story:text-[calc(12*var(--card-unit))]">
                      {formatCount(language.value)}
                    </span>
                  </div>
                ))
              ) : (
                <span className="font-mono-ui text-[9px] font-bold uppercase leading-[1.4] tracking-[0.12em]">
                  Only language with a known repo primary language
                </span>
              )}
            </div>
          </div>
          <MetaRow>
            <span>Counts by repo primary language</span>
          </MetaRow>
        </div>
      );
    }
  }

  if (spec.kind === 'beyond') {
    return (
      <div>
        <div className="@container">
          <div className="grid grid-cols-2 gap-2 story:gap-[calc(8*var(--card-unit))]">
            {view.stats.beyondCommits.map((item, index) => {
              const highlighted = index % 2 === 0;
              return (
                <div
                  className={`card-reveal flex min-h-[112px] min-w-0 flex-col justify-between border-2 border-[var(--card-text)] p-2.5 story:min-h-[calc(112*var(--card-unit))] story:p-[calc(10*var(--card-unit))] ${highlighted ? 'bg-[var(--card-figure)] text-[var(--card-accent-text)]' : 'bg-[var(--card-tile)] text-[var(--card-text)]'}`}
                  key={item.label}
                >
                  <span className="w-fit max-w-full border border-current px-1.5 py-1 font-mono-ui text-[9px] font-bold uppercase leading-[1.1] tracking-[0.1em] story:px-[calc(6*var(--card-unit))] story:py-[calc(4*var(--card-unit))] story:text-[calc(9*var(--card-unit))]">
                    {item.label}
                  </span>
                  <div className="@container mt-2 min-w-0 story:mt-[calc(8*var(--card-unit))]">
                    <div
                      className="card-display-type whitespace-nowrap tabular-nums font-black"
                      style={{
                        fontFamily: 'var(--font-geist), sans-serif',
                        fontWeight: 900,
                        letterSpacing: '-0.06em',
                        lineHeight: 0.84,
                        fontSize: posterCountSize(item.value),
                      }}
                    >
                      {formatCount(item.value)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <MetaRow>
          <span>Four counters GitHub reports directly</span>
        </MetaRow>
      </div>
    );
  }

  if (spec.kind === 'rhythm') {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    let busiest = 0;
    view.stats.weekdayTotals.forEach((value, index) => {
      if (value > (view.stats.weekdayTotals[busiest] ?? 0)) busiest = index;
    });
    return (
      <div>
        <Figure value={view.stats.weekdayTotals[busiest] ?? 0} active={active} />
        <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
          {days[busiest] ?? ''} is your busiest day.
        </p>
        <WeekdayBars totals={view.stats.weekdayTotals} />
        <MetaRow>
          <span>Busiest: {days[busiest] ?? ''} · {formatCount(view.stats.weekdayTotals[busiest] ?? 0)}</span>
          <span>First weekday wins a tie</span>
        </MetaRow>
      </div>
    );
  }

  if (spec.kind === 'week') {
    const week = view.stats.weekdayTotals;
    const weekendTotal = (week[0] ?? 0) + (week[6] ?? 0);
    const weekdayTotal = week.reduce((sum, value) => sum + value, 0) - weekendTotal;
    const percent = Math.round(view.stats.weekendShare * 100);
    return (
      <div>
        <div className="@container">
          <span
            className="card-display-type relative z-[1] block whitespace-nowrap tabular-nums"
            style={{
              fontFamily: 'var(--font-geist), sans-serif',
              fontSize: 'min(32.5cqi, 34vh)',
              fontWeight: 900,
              letterSpacing: '-0.05em',
              lineHeight: 0.82,
              color: 'var(--card-figure)',
            }}
            aria-hidden="true"
          >
            {percent}%
          </span>
          <span className="sr-only">{percent} percent</span>
        </div>
        <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
          of your contributions landed on a Saturday or Sunday.
        </p>
        <WeekSplitBar totals={week} />
        <MetaRow>
          <span>{formatCount(weekendTotal)} weekend · {formatCount(weekdayTotal)} weekday</span>
          <span>Derived from the daily calendar</span>
        </MetaRow>
      </div>
    );
  }

  if (spec.kind === 'contributions') {
    return (
      <div>
        <Figure value={view.total} active={active} />
        <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
          Every commit, pull request, review and issue GitHub counted for you.
        </p>
        <MetaRow>
          <span>GitHub calendar · last 365 days</span>
          {view.privateCount > 0 ? (
            <span className="rounded-full border px-[8px] py-[3px] story:px-[calc(8*var(--card-unit))] story:py-[calc(3*var(--card-unit))]" style={{ borderColor: 'var(--card-dim)' }}>
              {formatCount(view.privateCount)} private included · count only
            </span>
          ) : null}
        </MetaRow>
      </div>
    );
  }

  if (spec.kind === 'share') {
    return (
      <div>
        <div className="@container">
          <div
            className="card-display-type card-reveal"
            style={{
              fontFamily: 'var(--font-geist), sans-serif',
              fontSize: 'min(22cqi, 32vh)',
              fontWeight: 900,
              letterSpacing: '-0.05em',
              lineHeight: 0.82,
              color: 'var(--card-figure)',
            }}
          >
            last<br />
            <span className="whitespace-nowrap">365 days</span>
          </div>
        </div>
        <p className="card-reveal card-reveal-2 mt-4 max-w-[32ch] text-[15px] leading-[1.35] story:mt-[calc(16*var(--card-unit))] story:text-[calc(15*var(--card-unit))]">
          Contributions from the last 365 days.
        </p>
        <div className="card-reveal card-reveal-3 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono-ui text-[9px] uppercase tracking-[0.16em] story:mt-[calc(16*var(--card-unit))] story:gap-x-[calc(16*var(--card-unit))] story:gap-y-[calc(8*var(--card-unit))] story:text-[calc(9*var(--card-unit))]" style={{ color: 'var(--card-dim)' }}>
          <span>{view.displayName ? `${view.displayName} · @${view.handle}` : `@${view.handle}`}</span>
          <span>{formatCount(view.total)} contributions</span>
          <span>{view.archetype.title}</span>
        </div>
        <SaveShareCard
          href={`/api/share/github/${view.handle}`}
          filename={`devwrap-${view.handle}-rolling.png`}
        />
      </div>
    );
  }

  return (
    <div>
      <span
        className="block whitespace-nowrap"
        style={{
          fontFamily: 'var(--font-geist), sans-serif',
          fontSize: 'min(39cqi, 40vh)',
          fontWeight: 900,
          letterSpacing: '-0.05em',
          lineHeight: 0.82,
          color: 'var(--card-figure)',
        }}
        aria-hidden="true"
      >
        —
      </span>
      <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
        This card is not wired yet.
      </p>
      <MetaRow>
        <span>No figure is shown until it is verified</span>
      </MetaRow>
    </div>
  );
}
