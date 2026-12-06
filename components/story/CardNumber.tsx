'use client';

import { useEffect, useState } from 'react';
import { formatCount } from '@/lib/format';

const COUNT_DELAY_MS = 120;
const COUNT_DURATION_MS = 900;

/**
 * Width is picked from the digit count so a big number never clips at 390px.
 * The coefficients sit ~15% below the numeral's natural container fill: the
 * figure still dominates its card, but leaves the sentence and meta room to
 * breathe instead of stacking shoulder to shoulder.
 *
 * `--numeral-max` is the height budget. It does nothing on a phone, where the
 * card is narrower than 9:16 and width is always the tighter constraint, but on
 * a laptop card (exactly 9:16) it stops a two-digit number from growing taller
 * than the space under it. Without it "8" was larger than "5,047".
 */
function fontSizeFor(formatted: string): string {
  const length = formatted.length;
  if (length <= 2) return 'min(48.5cqi, 40vh, var(--numeral-max))';
  if (length === 3) return 'min(41cqi, 40vh, var(--numeral-max))';
  if (length === 4) return 'min(33cqi, 40vh, var(--numeral-max))';
  if (length === 5) return 'min(27cqi, 40vh, var(--numeral-max))';
  if (length === 6) return 'min(22cqi, 40vh, var(--numeral-max))';
  return 'min(18.5cqi, 40vh, var(--numeral-max))';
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
        className="card-display-type relative z-[1] block whitespace-nowrap tabular-nums"
        data-count-value={formatted}
        style={{
          fontFamily: 'var(--font-geist), sans-serif',
          fontSize: fontSizeFor(formatCount(value)),
          fontWeight: 900,
          letterSpacing: '-0.05em',
          lineHeight: 0.82,
          fontVariantNumeric: 'tabular-nums',
          color: 'var(--card-figure)',
        }}
        aria-hidden="true"
      >
        {formatted}
      </span>
      <span className="sr-only">{formatCount(value)}</span>
    </>
  );
}
