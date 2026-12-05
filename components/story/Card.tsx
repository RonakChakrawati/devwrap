import type { CSSProperties, ReactNode } from 'react';
import type { CardSpec } from '@/lib/story-cards';
import { DitheringShader } from '@/components/ui/dithering-shader';

interface CardProps {
  spec: CardSpec;
  index: number;
  year: number;
  period: { start: string; end: string };
  avatarUrl: string | null;
  active: boolean;
  children: ReactNode;
}

/**
 * One full-viewport card. Two registers alternate on a four-card beat:
 *
 * - `colour` — the accent is the ground and the ink is the field colour. Three
 *   cards in four, so the story reads as saturated blocks rather than a black
 *   deck with coloured punctuation.
 * - `ink` — the field is the ground and the accent is the figure. Every fourth
 *   card, so the eye gets a rest and the rhythm is audible.
 *
 * `--card-figure` is the one colour every graphic reads: numerals, the calendar
 * band, the bars. That is why the art inverts with the card for free.
 */
export function Card({ spec, index, year, period, avatarUrl, active, children }: CardProps) {
  const ground = spec.invert ? 'var(--field)' : spec.accent;
  // #3D5AFE is the only accent dark enough to need light ink: black on it is
  // 3.8:1, which passes for a 100px numeral and fails for a 16px sentence.
  const darkGround = !spec.invert && spec.accentIndex === 2;
  const figure = spec.invert ? spec.accent : darkGround ? 'var(--text)' : 'var(--field)';
  const ink = spec.invert || darkGround ? 'var(--text)' : 'var(--field)';
  // Secondary text keeps its hierarchy everywhere except the dark ground, where
  // even 80% white drops under 4.5:1 on this blue.
  const dim = spec.invert
    ? 'color-mix(in srgb, var(--text) 76%, transparent)'
    : darkGround
      ? 'var(--text)'
      : 'color-mix(in srgb, var(--field) 78%, transparent)';

  const style = {
    '--card-accent': spec.accent,
    '--card-ground': ground,
    '--card-figure': figure,
    '--card-dim': dim,
    backgroundColor: ground,
    color: ink,
  } as CSSProperties;

  // A field card ends in the calendar band, and the band must meet the bottom
  // edge. Every other card keeps the normal gutter.
  const hasBand = spec.layout === 'field' && spec.calendar !== null;

  return (
    <section
      data-index={index}
      data-active={active ? 'true' : 'false'}
      data-invert={spec.invert ? 'true' : 'false'}
      data-register={spec.invert ? 'ink' : 'colour'}
      data-accent={spec.accentIndex + 1}
      aria-label={`${spec.label}, card ${index + 1}`}
      className="relative flex h-[100dvh] w-full snap-start items-center justify-center"
    >
      {/* The surface owns the colour. On a phone it is the viewport; on a laptop
          it is a bounded portrait card floating on the field, so the desktop
          composition is card-sized instead of a phone layout stretched wide.
          The desktop top inset is 72 design px rather than the phone's 96: at
          640px tall the calendar band already takes 28% of the card, and 96px
          of air above an 11px label pushed the densest card into the header. */}
      <div
        data-card-surface=""
        className={`relative flex h-full w-full flex-col overflow-hidden px-6 pt-24 story:h-[var(--story-height)] story:w-[var(--story-width)] story:rounded-[calc(28*var(--card-unit))] story:px-[calc(24*var(--card-unit))] story:pt-[calc(72*var(--card-unit))] ${
          hasBand ? 'pb-0' : 'pb-14 story:pb-[calc(56*var(--card-unit))]'
        }`}
        style={style}
      >
            {spec.layout !== 'field' || !spec.calendar ? (
              <>
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <path
                    d={spec.contour}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={0.3}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    opacity={0.14}
                  />
                </svg>
                <DitheringShader
                  className="absolute inset-0 -z-10 pointer-events-none"
                  shape="wave"
                  type="8x8"
                  colorBack="transparent"
                  colorFront={`color-mix(in srgb, var(--card-accent) 35%, transparent)`}
                  pxSize={3}
                  speed={0.5}
                />
              </>
            ) : null}

        {/* No z-index here on purpose: the share link raises itself to z-20 to sit
            above Story's fixed tap zones, which only works while no ancestor opens
            an earlier stacking context. */}
        <div data-card-shell="" className="mx-auto flex h-full min-h-0 w-full flex-col">
          <header className="card-reveal flex items-baseline justify-between gap-4 story:mb-[calc(8*var(--card-unit))]">
            <span
              className="font-mono-ui text-[11px] uppercase tracking-[0.24em] story:text-[calc(11*var(--card-unit))]"
              style={{ color: 'var(--card-figure)' }}
            >
              {spec.label}
            </span>
            <div className="flex items-center gap-2">
              {avatarUrl && (
                <img
                  src={avatarUrl}
                  alt=""
                  className="h-5 w-5 rounded-full border border-current"
                  style={{ borderColor: 'var(--card-figure)' }}
                />
              )}
              <span
                className="font-mono-ui text-[11px] tracking-[0.18em] story:text-[calc(11*var(--card-unit))]"
                style={{ color: 'var(--card-dim)' }}
              >
                {'last 365 days'}
              </span>
            </div>
          </header>

          <div
            className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${
              spec.layout === 'monument' ? 'justify-end' : 'justify-end story:justify-start'
            } ${hasBand ? 'pb-6 story:pb-[calc(24*var(--card-unit))]' : ''}`}
          >
            <div className="min-w-0">{children}</div>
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
