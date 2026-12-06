import type { CSSProperties, ReactNode } from 'react';
import type { CardSpec } from '@/lib/story-cards';
import { cardThemeFor } from '@/lib/theme';
import { CardArtwork } from './CardArtwork';

interface CardProps {
  spec: CardSpec;
  index: number;
  year: number;
  handle: string;
  avatarUrl: string | null;
  active: boolean;
  children: ReactNode;
}

const artworkHeight: Record<CardSpec['layout'], string> = {
  monument: 'h-[48%]',
  split: 'h-[38%]',
  field: 'h-[24%]',
  grid: 'h-[34%]',
  index: 'h-[42%]',
};

/** A poster-like story surface with a card-specific palette and graphic system. */
export function Card({ spec, index, year, handle, avatarUrl, active, children }: CardProps) {
  const theme = cardThemeFor(handle, year, index);

  const style = {
    '--card-ground': theme.surface,
    '--card-text': theme.text,
    '--card-figure': theme.accent,
    '--card-accent-text': theme.accentText,
    '--card-register': theme.register,
    '--card-register-text': theme.registerText,
    '--card-dim': theme.muted,
    '--card-tile': theme.tile,
    backgroundColor: 'var(--card-ground)',
    color: 'var(--card-text)',
  } as CSSProperties;

  // A field card ends in the calendar band, and the band must meet the bottom
  // edge. Every other card keeps the normal gutter.
  const hasBand = spec.layout === 'field' && spec.calendar !== null;

  return (
    <section
      data-index={index}
      data-kind={spec.kind}
      data-active={active ? 'true' : 'false'}
      aria-label={`${spec.label}, card ${index + 1}`}
      className="relative flex h-[100dvh] w-full snap-start items-center justify-center"
      style={{ backgroundColor: 'var(--story-void)' }}
    >
      <div className="story-wallpaper" aria-hidden="true" />
      {/* The surface owns the colour. On a phone it is the viewport; on a laptop
          it is a bounded portrait card floating on the field, so the desktop
          composition is card-sized instead of a phone layout stretched wide.
          The desktop top inset is 72 design px rather than the phone's 96: at
          640px tall the calendar band already takes 28% of the card, and 96px
          of air above an 11px label pushed the densest card into the header. */}
      <div
        data-card-surface=""
        className={`relative flex h-full w-full flex-col overflow-hidden border-2 border-[var(--card-text)] px-6 pt-24 story:h-[var(--story-height)] story:w-[var(--story-width)] story:rounded-none story:border-[calc(2*var(--card-unit))] story:px-[calc(24*var(--card-unit))] story:pt-[calc(72*var(--card-unit))] ${
          hasBand ? 'pb-0' : 'pb-14 story:pb-[calc(56*var(--card-unit))]'
        }`}
        style={style}
      >
        <div className={`pointer-events-none absolute inset-x-0 top-0 ${artworkHeight[spec.layout]} overflow-hidden`} aria-hidden="true">
          <CardArtwork
            className="absolute inset-0 h-full w-full"
            accent={theme.accent}
            ink={theme.text}
            contour={spec.contour}
            kind={spec.kind}
            variant={index}
          />
        </div>

        {/* No z-index here on purpose: the share link raises itself to z-20 to sit
            above Story's fixed tap zones, which only works while no ancestor opens
            an earlier stacking context. */}
        <div data-card-shell="" className="relative mx-auto flex h-full min-h-0 w-full flex-col">
          <header className="card-reveal relative z-[1] flex items-start justify-between gap-4 story:mb-[calc(8*var(--card-unit))]">
            <span
              className="border-2 border-[var(--card-text)] bg-[var(--card-text)] px-3 py-2 font-mono-ui text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--card-ground)] story:px-[calc(12*var(--card-unit))] story:py-[calc(8*var(--card-unit))] story:text-[calc(10*var(--card-unit))]"
            >
              {spec.label}
            </span>
            {avatarUrl && (
              <img
                src={avatarUrl}
                alt={`${handle} profile picture`}
                className="h-9 w-9 rounded-full border-2 border-current object-cover story:h-[calc(36*var(--card-unit))] story:w-[calc(36*var(--card-unit))]"
                style={{ borderColor: 'var(--card-figure)' }}
              />
            )}
          </header>

          {/* The desktop inset above the content plate is 4.5% of the card, not
              7%: the rhythm plate is the densest thing in the story, and at
              564px (a 660px-tall laptop window) a 7% inset put its bottom
              border 4px past the column and under the calendar band. The plate
              must fit the column at every size the gate probes. */}
          <div
            className={`flex min-h-0 flex-1 flex-col overflow-y-auto pt-[12dvh] story:pt-[calc(var(--story-height)*0.045)] ${
              spec.layout === 'monument' ? 'justify-end story:justify-center' : 'justify-end story:justify-start'
            } ${hasBand ? 'pb-6 story:pb-[calc(24*var(--card-unit))]' : ''}`}
          >
            <div
              className="min-w-0 border-y-2 border-[var(--card-text)] px-3 py-4 story:px-[calc(12*var(--card-unit))] story:py-[calc(16*var(--card-unit))]"
              style={{ backgroundColor: 'var(--card-ground)' }}
            >
              {children}
            </div>
          </div>

          {hasBand && spec.calendar ? (
            <aside
              className="-mx-6 flex min-h-0 w-[calc(100%+48px)] flex-[0_0_28%] items-end story:-mx-[calc(24*var(--card-unit))] story:w-[calc(100%+48*var(--card-unit))] story:flex-[0_0_24%]"
              aria-hidden="true"
            >
              <svg
                className="h-full w-full"
                viewBox={`0 0 ${spec.calendar.columns} ${spec.calendar.rows}`}
                preserveAspectRatio="xMidYMax meet"
                style={{ color: 'var(--card-figure)' }}
                aria-hidden="true"
              >
                {spec.calendar.paths.map((path, bucket) => (
                  <path
                    key={bucket}
                    d={path}
                    fill="currentColor"
                    opacity={[0.16, 0.36, 0.82][bucket] ?? 1}
                  />
                ))}
              </svg>
            </aside>
          ) : null}
        </div>
      </div>
    </section>
  );
}
