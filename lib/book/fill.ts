/** The book's sheets, newest component first. Null is a quiet pattern page, used while there are too few components. */
export function fillBook<T extends { added: string }>(entries: T[], sheets = 48): (T | null)[] {
  const newest = entries.toSorted((a, b) => b.added.localeCompare(a.added)).slice(0, sheets)
  const every = newest.length < 12 ? 4 : 1
  return Array.from({ length: sheets }, (_, i) => (i % every ? null : newest[(i / every) % newest.length]) ?? null)
}
