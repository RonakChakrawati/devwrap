import type { CSSProperties, ReactNode } from 'react';
import type { CardSpec } from '@/lib/story-cards';

interface CardProps {
  spec: CardSpec;
  index: number;
  year: number;
  active: boolean;
  children: ReactNode;
}

/**
 * One full-viewport card: label at the top, content anchored to the bottom,
 * a deterministic contour behind both. Every colour is a token; the accent is
 * the only per-card variable and it is assigned by `buildCards`, never here.
 */
export function Card({ spec, index, year, active, children }: CardProps) {
  const style = {
    '--card-accent': spec.accent,
    '--card-dim': spec.invert
      ? 'color-mix(in srgb, var(--field) 62%, transparent)'
      : 'var(--text-dim)',
    '--card-label': spec.invert ? 'var(--field)' : 'var(--card-accent)',
    backgroundColor: spec.invert ? 'var(--text)' : 'var(--field)',
    color: spec.invert ? 'var(--field)' : 'var(--text)',
  } as CSSProperties;

  return (
    <section
      data-index={index}
      data-active={active ? 'true' : 'false'}
      data-invert={spec.invert ? 'true' : 'false'}
      aria-label={`${spec.label}, card ${index + 1}`}
      className="relative flex h-[100dvh] w-full snap-start flex-col overflow-hidden px-6 pb-14 pt-24"
      style={style}
    >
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
          opacity={0.16}
        />
      </svg>

      {/* No z-index here on purpose: the share link raises itself to z-20 to sit
          above Story's fixed tap zones, which only works while no ancestor opens
          an earlier stacking context. */}
      <div className="relative mx-auto flex h-full w-full max-w-[1100px] flex-col justify-between">
        <header className="card-reveal flex items-baseline justify-between gap-4">
          <span
            className="font-mono-ui text-[11px] uppercase tracking-[0.24em]"
            style={{ color: 'var(--card-label)' }}
          >
            {spec.label}
          </span>
          <span
            className="font-mono-ui text-[11px] tracking-[0.18em]"
            style={{ color: 'var(--card-dim)' }}
          >
            {year}
          </span>
        </header>

        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
