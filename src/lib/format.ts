const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-09" → "Sep 2026"; a bare year stays as it is. Dates are validated as YYYY or YYYY-MM upstream. */
export function formatNewsDate(date: string): string {
  const [year, month] = date.split('-');
  const name = month ? MONTHS[Number(month) - 1] : undefined;
  return name ? `${name} ${year}` : year;
}

/**
 * Newest first, so "append a [[news]] entry" in the web editor shows up at the top.
 * Dates are "YYYY" or "YYYY-MM"; a bare year sorts after the months of that year.
 */
export function sortNewestFirst<T extends { date: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date));
}
