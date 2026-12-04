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
