import type { ReactNode } from 'react';
import { formatCount } from '@/lib/format';
import type { CardSpec, StoryView } from '@/lib/story-cards';
import { CardNumber } from './CardNumber';
import { LanguageBar, RankLadder, WeekdayBars, WeekSplitBar } from './CardArt';

interface CardContentProps {
  spec: CardSpec;
  view: StoryView;
  active: boolean;
}

function AccentRule() {
  return (
    <div
      className="card-reveal mb-6 h-[3px] w-12 story:mb-[calc(24*var(--card-unit))] story:h-[calc(3*var(--card-unit))] story:w-[calc(48*var(--card-unit))]"
      style={{ backgroundColor: 'var(--card-figure)' }}
    />
  );
}

function MetaRow({ children }: { children: ReactNode }) {
  return (
    <div
      className="card-reveal card-reveal-3 mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono-ui text-[10px] uppercase tracking-[0.18em] story:mt-[calc(32*var(--card-unit))] story:gap-x-[calc(16*var(--card-unit))] story:gap-y-[calc(8*var(--card-unit))] story:text-[calc(10*var(--card-unit))]"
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
      const [, m, d] = day.split('-');
      const label = `${MONTHS[Number(m) - 1] ?? ''} ${d ?? ''}`;
      return (
        <div>
          <AccentRule />
          <div className="@container">
            <div
              className="whitespace-nowrap"
              style={{
                fontFamily: 'var(--font-geist), sans-serif',
                fontWeight: 900,
                letterSpacing: '-0.05em',
                lineHeight: 0.82,
                fontSize: 'min(22cqi, 30vh)',
              }}
            >
              {label}
            </div>
          </div>
          <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
            Your first contribution of the last 365 days.
          </p>
          <MetaRow>
            <span>{formatCount(view.stats.activeDays)} active days in the last 365 days</span>
          </MetaRow>
        </div>
      );
    }
  }

  if (spec.kind === 'archetype') {
    return (
      <div>
        <AccentRule />
        <h2 className="card-reveal max-w-[14ch] text-[clamp(32px,8vw,72px)] font-black leading-[0.9] tracking-[-0.04em] story:text-[calc(72*var(--card-unit))]">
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
        <AccentRule />
        <Figure value={view.stats.longestStreak} active={active} />
        <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
          {formatCount(view.stats.longestStreak)} days in a row without breaking the chain.
        </p>
        <MetaRow>
          <span>of {formatCount(view.stats.activeDays)} active days</span>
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
          <AccentRule />
          <div className="grid items-start gap-7 story:gap-[calc(28*var(--card-unit))]">
            <div className="@container min-w-0">
              <CardNumber value={top.value} active={active} />
            </div>
            <div className="min-w-0">
              <p className="card-reveal card-reveal-2 break-words font-mono-ui text-[15px] uppercase tracking-[0.08em] story:text-[calc(15*var(--card-unit))]">
                {top.label}
              </p>
              {others.length > 0 ? <RankLadder items={others} /> : null}
              <MetaRow>
                <span>{others.length > 0 ? 'Ranked by commits in the year' : 'Only repo with commits'}</span>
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
      return (
        <div>
          <AccentRule />
          <div className="grid items-start gap-7 story:gap-[calc(28*var(--card-unit))]">
            <div className="@container min-w-0">
              <CardNumber value={top.value} active={active} />
            </div>
            <div className="min-w-0">
              <p className="card-reveal card-reveal-2 max-w-[32ch] text-[17px] leading-[1.35] story:text-[calc(17*var(--card-unit))]">
                {top.label} leads.
              </p>
              <LanguageBar items={view.stats.topLanguages} />
              <MetaRow>
                {view.stats.topLanguages.slice(1).map((language) => (
                  <span key={language.label}>{language.label} · {formatCount(language.value)}</span>
                ))}
                <span>Counts by repo primary language</span>
              </MetaRow>
            </div>
          </div>
        </div>
      );
    }
  }

  if (spec.kind === 'beyond') {
    return (
      <div>
        <AccentRule />
        <div className="grid grid-cols-2 gap-x-6 gap-y-7 story:gap-x-[calc(24*var(--card-unit))] story:gap-y-[calc(28*var(--card-unit))]">
          {view.stats.beyondCommits.map((item) => (
            <div className="card-reveal @container" key={item.label}>
              <div
                className="tabular-nums"
                style={{
                  fontFamily: 'var(--font-geist), sans-serif',
                  fontWeight: 900,
                  letterSpacing: '-0.04em',
                  lineHeight: 0.9,
                  fontSize: 'min(24cqi, 40vh)',
                }}
              >
                {formatCount(item.value)}
              </div>
              <div className="font-mono-ui mt-2 text-[10px] uppercase tracking-[0.16em] story:mt-[calc(8*var(--card-unit))] story:text-[calc(10*var(--card-unit))]" style={{ color: 'var(--card-dim)' }}>
                {item.label}
              </div>
            </div>
          ))}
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
        <AccentRule />
        <Figure value={view.stats.weekdayTotals[busiest] ?? 0} active={active} />
        <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
          {days[busiest] ?? ''} is your busiest day.
        </p>
        <WeekdayBars totals={view.stats.weekdayTotals} />
        <MetaRow>
          {view.stats.weekdayTotals.map((value, index) => (
            <span key={index}>{['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][index] ?? ''} · {formatCount(value)}</span>
          ))}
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
        <AccentRule />
        <div className="@container">
          <span
            className="block whitespace-nowrap tabular-nums"
            style={{
              fontFamily: 'var(--font-geist), sans-serif',
              fontSize: 'min(32.5cqi, 34vh)',
              fontWeight: 900,
              letterSpacing: '-0.05em',
              lineHeight: 0.82,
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
        <AccentRule />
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
        <AccentRule />
        <div className="@container">
          <div
            className="card-reveal"
            style={{
              fontFamily: 'var(--font-geist), sans-serif',
              fontSize: 'min(33cqi, 40vh)',
              fontWeight: 900,
              letterSpacing: '-0.05em',
              lineHeight: 0.82,
            }}
          >
            {'last 365 days'}
          </div>
        </div>
        <p className="card-reveal card-reveal-2 mt-8 max-w-[32ch] text-[17px] leading-[1.4] story:mt-[calc(32*var(--card-unit))] story:text-[calc(17*var(--card-unit))]">
          Contributions from the last 365 days.
        </p>
        <MetaRow>
          <span>{view.displayName ? `${view.displayName} · @${view.handle}` : `@${view.handle}`}</span>
          <span>{formatCount(view.total)} contributions</span>
          <span>{view.archetype.title}</span>
        </MetaRow>
        {/* `relative z-20` clears Story's fixed tap zones at z-10, so the one
            interactive element on the story is actually clickable. */}
        <a
          href={`/api/share/github/${view.handle}`}
          download={`devwrap-${view.handle}-rolling.png`}
          className="spotify-pill font-mono-ui relative z-20 mt-8 inline-block bg-[var(--spotify-green)] px-5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--field)] transition-opacity hover:opacity-90 story:mt-[calc(32*var(--card-unit))] story:px-[calc(20*var(--card-unit))] story:py-[calc(8*var(--card-unit))] story:text-[calc(11*var(--card-unit))]"
        >
          Save the card
        </a>
      </div>
    );
  }

  return (
    <div>
      <AccentRule />
      <span
        className="block whitespace-nowrap"
        style={{
          fontFamily: 'var(--font-geist), sans-serif',
          fontSize: 'min(39cqi, 40vh)',
          fontWeight: 900,
          letterSpacing: '-0.05em',
          lineHeight: 0.82,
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
