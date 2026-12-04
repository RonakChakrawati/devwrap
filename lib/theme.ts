/**
 * The Night Atlas palette as literal values.
 *
 * The story DOM uses the custom properties in `app/globals.css`. Satori — the
 * renderer behind `ImageResponse` — never sees a browser, so it cannot resolve
 * `var(--...)`. The share image therefore needs hex.
 *
 * This is the only TypeScript file allowed to carry colour literals. Keep it in
 * sync with `app/globals.css`; the two are one palette with two consumers.
 */
export const palette = {
  field: '#0A0B0F',
  field2: '#12141C',
  contour: '#FFFFFF',
  text: '#F7F6F3',
  textDim: 'rgba(247,246,243,0.62)',
} as const;

/** Same order as `--accent-1` … `--accent-5`. */
export const ACCENTS = ['#FF4D2E', '#E8FF5A', '#3D5AFE', '#B69CFF', '#5CF2C0'] as const;

export type Accent = (typeof ACCENTS)[number];

export function accentHex(index: number): Accent {
  const wrapped = ((index % ACCENTS.length) + ACCENTS.length) % ACCENTS.length;
  return ACCENTS[wrapped] ?? ACCENTS[0];
}
