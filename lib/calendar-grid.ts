export interface CalendarDay { date: string; count: number }

/**
 * Builds geometry for active days only in two chronological half-year bands.
 * The wrap is display-only grouping; the three count buckets (1, 2-4, 5+)
 * add visual hierarchy and are not additional data claims. Paths use viewBox
 * units `0 0 {columns} {rows}`.
 */
export function calendarArt(days: CalendarDay[]): { paths: string[]; bands: number; weeks: number; columns: number; rows: number; cells: number } {
  const paths = ['', '', ''];
  const placements: { column: number; weekday: number; bucket: number }[] = [];
  const ordered = [...days].filter((day) => day.count > 0).sort((a, b) => a.date.localeCompare(b.date));
  for (const day of ordered) {
    const [yearText, monthText, dateText] = day.date.split('-');
    const year = Number(yearText);
    const month = Number(monthText);
    const date = Number(dateText);
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(date)) continue;
    const stamp = Date.UTC(year, month - 1, date);
    const weekday = new Date(stamp).getUTCDay();
    const yearStart = Date.UTC(year, 0, 1);
    const dayIndex = Math.floor((stamp - yearStart) / 86400000);
    const firstWeekday = new Date(yearStart).getUTCDay();
    const column = Math.floor((dayIndex + firstWeekday) / 7);
    const bucket = day.count === 1 ? 0 : day.count < 5 ? 1 : 2;
    placements.push({ column, weekday, bucket });
  }
  const highestColumn = placements.reduce((highest, cell) => Math.max(highest, cell.column), -1);
  const weeks = Math.max(53, highestColumn + 1);
  const bands = 2;
  const columns = Math.ceil(weeks / bands);
  const rows = 7 * bands;
  for (const cell of placements) {
    const band = Math.floor(cell.column / columns);
    const column = cell.column % columns;
    const row = band * 7 + cell.weekday;
    const x = column + 0.12;
    const y = row + 0.12;
    paths[cell.bucket] = `${paths[cell.bucket] ?? ''}M${x.toFixed(2)} ${y.toFixed(2)}h0.76v0.76h-0.76z`;
  }
  return { paths, bands, weeks, columns, rows, cells: placements.length };
}
