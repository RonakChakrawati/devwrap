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
