/**
 * Locale-independent number formatting.
 *
 * `toLocaleString` output depends on the runtime locale, so the same number can
 * render as "5.047" on one machine and "5,047" on another. Every figure in the
 * story goes through this function instead.
 */
export function formatCount(value: number): string {
  const rounded = Math.round(value);
  const digits = Math.abs(rounded).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return rounded < 0 ? `-${grouped}` : grouped;
}

/**
 * A formatted count with an agreeing noun.
 *
 * `formatCount` owns the digits; this owns the agreement. "1 days in a row"
 * makes a story that claims precision look careless, and the singular has to
 * follow the rounded value that is actually printed, not the raw one.
 */
export function pluralCount(value: number, singular: string, plural = `${singular}s`): string {
  return `${formatCount(value)} ${Math.round(value) === 1 ? singular : plural}`;
}
