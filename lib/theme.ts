/**
 * Spotify-inspired palette as literal values.
 *
 * The story DOM uses the custom properties in `app/globals.css`. Satori — the
 * renderer behind `ImageResponse` — never sees a browser, so it cannot resolve
 * `var(--...)`. The share image therefore needs hex.
 *
 * This is the only TypeScript file allowed to carry colour literals. Keep it in
 * sync with `app/globals.css`; the two are one palette with two consumers.
 */
export const palette = {
  field: '#121212',
  field2: '#181818',
  field3: '#1F1F1F',
  contour: '#B3B3B3',
  text: '#FFFFFF',
  textDim: '#B3B3B3',
  green: '#1ED760',
} as const;
