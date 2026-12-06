/**
 * High-contrast poster palettes, with a registration ink per card.
 *
 * Every pair below is enforced by `pnpm check:ui`, which reads the resolved
 * custom properties off the rendered card rather than trusting this table:
 * body and meta ≥ 4.5:1 on the surface, figures ≥ 3:1, and the chip, tile and
 * registration-stamp inks ≥ 4.5:1 on their own grounds. Change a value here and
 * the gate tells you which card broke.
 *
 * `registerText` is the ink for the `register` stamp. It cannot be derived from
 * `text`: the blue and ink cards use cream text, which is unreadable on a hot
 * pink stamp, so each colourway carries the ink its stamp actually needs.
 */
export const cardThemes = [
  { surface: '#FF493C', text: '#080808', muted: '#33100D', accent: '#FFFFFF', accentText: '#080808', register: '#C9FF00', registerText: '#080808', tile: '#FF6B5D' },
  { surface: '#E6199B', text: '#12000B', muted: '#1A000E', accent: '#FFF7E8', accentText: '#12000B', register: '#C9FF00', registerText: '#12000B', tile: '#F42BB0' },
  { surface: '#2116E8', text: '#F7F2E9', muted: '#D5D0FF', accent: '#F7F2E9', accentText: '#101010', register: '#FF35B8', registerText: '#101010', tile: '#352BEF' },
  { surface: '#C9F900', text: '#11100F', muted: '#343A08', accent: '#2515C2', accentText: '#FFFFFF', register: '#FF35B8', registerText: '#11100F', tile: '#DFFF4A' },
  { surface: '#080808', text: '#F7F2E9', muted: '#C8C3B8', accent: '#FF35B8', accentText: '#080808', register: '#C9FF00', registerText: '#080808', tile: '#242424' },
] as const;

export type CardTheme = (typeof cardThemes)[number];

/** Stable palette order for a profile, with a different print treatment per card. */
export function cardThemeFor(handle: string, year: number, cardIndex: number): CardTheme {
  const seed = `${handle}|${year}`;
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
  }
  const start = (hash >>> 0) % cardThemes.length;
  const selected = cardThemes[(start + cardIndex) % cardThemes.length];
  return selected ?? cardThemes[0];
}

/**
 * The share poster's roles, mapped from a card colourway.
 *
 * The poster is the same print as the share card it is saved from, so it has no
 * palette of its own: every role below is a value this file already defines.
 * Keeping the mapping here means the DOM-free data check can prove the poster's
 * pairings without a browser, and no Satori consumer needs a hex of its own.
 *
 * The poster deliberately has no second accent ink for the tile panels.
 * `accent` on `tile` is 2.8:1 on the coral colourway, so tile panels carry
 * `text` and `muted`, which hold ≥ 4.5:1 on every tile.
 */
export interface PosterPalette {
  ground: string;
  text: string;
  muted: string;
  figure: string;
  figureText: string;
  tile: string;
  stamp: string;
  stampText: string;
}

export function posterPaletteFor(handle: string, year: number, cardIndex: number): PosterPalette {
  const theme = cardThemeFor(handle, year, cardIndex);
  return {
    ground: theme.surface,
    text: theme.text,
    muted: theme.muted,
    figure: theme.accent,
    figureText: theme.accentText,
    tile: theme.tile,
    stamp: theme.register,
    stampText: theme.registerText,
  };
}
