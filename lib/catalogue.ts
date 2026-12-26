import { categories, type Category, type Entry } from "./types.ts"

/** The part of a component that lists and cards need. The code stays on the component's own page. */
export type Brief = Pick<Entry, "slug" | "name" | "description" | "category" | "added"> & {
  background?: string
  /** Set once previews are recorded. Changes when they do. */
  media?: string
}

export type Filters = { q?: string; category?: string | null; sort?: string | null; favourites?: Set<string> }

export const isCategory = (value: unknown): value is Category => typeof value === "string" && Object.hasOwn(categories, value)

const byName = (a: Brief, b: Brief) => a.name.localeCompare(b.name)
const byNewest = (a: Brief, b: Brief) => b.added.localeCompare(a.added) || byName(a, b)

export function filterEntries<T extends Brief>(entries: T[], { q = "", category, sort, favourites }: Filters): T[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return entries
    .filter((e) => {
      const text = `${e.name} ${e.description} ${categories[e.category]}`.toLowerCase()
      return words.every((word) => text.includes(word)) && (!isCategory(category) || e.category === category) && (!favourites || favourites.has(e.slug))
    })
    .sort(sort === "name" ? byName : byNewest)
}

export const isNew = (added: string, now: number) => now - Date.parse(added) < 30 * 24 * 60 * 60 * 1000

export const newSince = <T extends Brief>(entries: T[], lastVisit: string | null) =>
  lastVisit === null ? [] : entries.filter((e) => e.added > lastVisit)

/** The sidebar's order: by category, newest first in each. */
export const inOrder = <T extends Brief>(entries: T[]) =>
  (Object.keys(categories) as Category[]).flatMap((category) => filterEntries(entries, { category }))

export function neighbours<T extends Brief>(entries: T[], slug: string): { previous?: T; next?: T } {
  const list = inOrder(entries)
  const at = list.findIndex((e) => e.slug === slug)
  return { previous: list[at - 1], next: list[at + 1] }
}

export function related<T extends Brief>(entries: T[], slug: string): T[] {
  const category = entries.find((e) => e.slug === slug)?.category
  return filterEntries(entries, { category }).filter((e) => e.slug !== slug).slice(0, 3)
}
