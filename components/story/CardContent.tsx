import type { ReactNode } from 'react';
import { formatCount } from '@/lib/format';
import type { CardSpec, StoryView } from '@/lib/story-cards';
import { CardNumber } from './CardNumber';

interface CardContentProps {
  spec: CardSpec;
  view: StoryView;
  active: boolean;
}

function AccentRule() {
  return (
    <div
      className="card-reveal mb-5 h-[3px] w-12"
      style={{ backgroundColor: 'var(--card-accent)' }}
    />
  );
}

function MetaRow({ children }: { children: ReactNode }) {
  return (
    <div
      className="card-reveal card-reveal-3 mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono-ui text-[10px] uppercase tracking-[0.18em]"
      style={{ color: 'var(--card-dim)' }}
    >
      {children}
    </div>
  );
}

/**
 * Only the contributions card is wired. Every other kind renders a placeholder
 * with the correct label and no figure at all — an em-dash, never a zero and
 * never an interpolated number.
 */
export function CardContent({ spec, view, active }: CardContentProps) {
  if (spec.kind === 'first-commit') {
    const day = view.stats.firstActiveDay;
    if (day) {
      const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      const [y, m, d] = day.split('-');
      const label = `${MONTHS[Number(m) - 1] ?? ''} ${d ?? ''}`;
      void y;
      return (
        <div>
          <AccentRule />
          <div className="card-reveal" style={{ fontFamily: 'var(--font-geist), sans-serif', fontWeight: 900, letterSpacing: '-0.06em', lineHeight: 0.82, fontSize: 'clamp(72px, 22vw, 200px)' }}>
            {label}
          </div>
          <p className="card-reveal card-reveal-2 mt-6 max-w-[32ch] text-[17px] leading-[1.35]">Your first contribution of the year.</p>
          <MetaRow><span>{formatCount(view.stats.activeDays)} active days in {view.year}</span></MetaRow>
        </div>
      );
    }
  }

  if (spec.kind === 'archetype') {
    return (
      <div>
        <AccentRule />
        <h2 className="card-reveal text-[clamp(48px,13vw,104px)] font-black leading-[0.88] tracking-[-0.04em]">{view.archetype.title}</h2>
        <p className="card-reveal card-reveal-2 mt-5 max-w-[30ch] text-[17px] leading-[1.35]" style={{ color: 'var(--card-dim)' }}>{view.archetype.line}</p>
        <MetaRow><span>One status, picked by a fixed rule table</span></MetaRow>
      </div>
    );
  }

  if (spec.kind === 'streak') {
    return (
      <div>
        <AccentRule />
        <CardNumber value={view.stats.longestStreak} active={active} />
        <p className="card-reveal card-reveal-2 mt-6 max-w-[32ch] text-[17px] leading-[1.35]">{formatCount(view.stats.longestStreak)} days in a row without breaking the chain.</p>
        <MetaRow><span>of {formatCount(view.stats.activeDays)} active days</span></MetaRow>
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
          <CardNumber value={top.value} active={active} />
          <p className="card-reveal card-reveal-2 mt-5 break-words font-mono-ui text-[15px] uppercase tracking-[0.08em]">{top.label}</p>
          <MetaRow>
            {others.length > 0
              ? others.map((repo) => <span key={repo.label}>{repo.label} · {formatCount(repo.value)}</span>)
              : <span>Only repo with commits</span>}
          </MetaRow>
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
          <CardNumber value={top.value} active={active} />
          <p className="card-reveal card-reveal-2 mt-5 max-w-[32ch] text-[17px] leading-[1.35]">{top.label} leads.</p>
          <MetaRow>
            {view.stats.topLanguages.slice(1).map((language) => <span key={language.label}>{language.label} · {formatCount(language.value)}</span>)}
            <span>Counts by repo primary language</span>
          </MetaRow>
        </div>
      );
    }
  }

  if (spec.kind === 'contributions') {
    return (
      <div>
        <AccentRule />
        <CardNumber value={view.total} active={active} />
        <p className="card-reveal card-reveal-2 mt-6 max-w-[32ch] text-[17px] leading-[1.35]">
          Every commit, pull request, review and issue GitHub counted for you.
        </p>
        <MetaRow>
          <span>GitHub calendar · {view.year}</span>
          {view.privateCount > 0 ? (
            <span
              className="border px-[8px] py-[3px]"
              style={{ borderColor: 'var(--card-dim)' }}
            >
              {formatCount(view.privateCount)} private included · count only
            </span>
          ) : null}
        </MetaRow>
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
          fontSize: 'clamp(96px, 30vw, 240px)',
          fontWeight: 900,
          letterSpacing: '-0.06em',
          lineHeight: 0.82,
        }}
        aria-hidden="true"
      >
        —
      </span>
      <p className="card-reveal card-reveal-2 mt-6 max-w-[32ch] text-[17px] leading-[1.35]">
        This card is not wired yet.
      </p>
      <MetaRow>
        <span>No figure is shown until it is verified</span>
      </MetaRow>
    </div>
  );
}
