'use client';

import { useEffect, useState } from 'react';
import { formatCount } from '@/lib/format';

const COUNT_DELAY_MS = 120;
const COUNT_DURATION_MS = 900;

/** Width is picked from the digit count so a big number never clips at 390px. */
function fontSizeFor(formatted: string): string {
  const digits = formatted.replace(/[^0-9]/g, '').length;
  if (digits <= 3) return 'clamp(96px, 30vw, 240px)';
  if (digits <= 5) return 'clamp(72px, 22vw, 200px)';
  return 'clamp(52px, 16vw, 150px)';
}

interface CardNumberProps {
  value: number;
  active: boolean;
}

export function CardNumber({ value, active }: CardNumberProps) {
  // The server and the first client render both hold the true number, so a
  // screenshot or a failed hydration never shows a zero.
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!active) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || value === 0) {
      setShown(value);
      return;
    }

    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      if (start === null) start = now;
      const elapsed = now - start - COUNT_DELAY_MS;
      const progress = elapsed <= 0 ? 0 : Math.min(1, elapsed / COUNT_DURATION_MS);
      const eased = 1 - (1 - progress) ** 3;
      setShown(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [active, value]);

  const formatted = formatCount(shown);

  return (
    <>
      <span
        className="block whitespace-nowrap tabular-nums"
        style={{
          fontFamily: 'var(--font-geist), sans-serif',
          fontSize: fontSizeFor(formatCount(value)),
          fontWeight: 900,
          letterSpacing: '-0.06em',
          lineHeight: 0.82,
          fontVariantNumeric: 'tabular-nums',
        }}
        aria-hidden="true"
      >
        {formatted}
      </span>
      <span className="sr-only">{formatCount(value)}</span>
    </>
  );
}
