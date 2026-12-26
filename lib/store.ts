import { useSyncExternalStore } from "react"

/** Storage can be full, blocked or hold something odd. None of that should reach the visitor. */
export function readStore<T>(key: string, fallback: T): T {
  try {
    const text = localStorage.getItem(key)
    return text === null ? fallback : (JSON.parse(text) as T)
  } catch {
    return fallback
  }
}

export function writeStore(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Kept in memory for this visit only.
  }
}

const none: Set<string> = new Set()
let favourites: Set<string> | undefined
const listeners = new Set<() => void>()

function savedFavourites() {
  const saved = readStore<unknown>("favourites", [...(favourites ?? [])])
  return new Set(Array.isArray(saved) ? saved.filter((slug) => typeof slug === "string") : [])
}

function toggleFavourite(slug: string) {
  // Read again first, so a second tab's favourites are not lost.
  const next = savedFavourites()
  if (!next.delete(slug)) next.add(slug)
  favourites = next
  writeStore("favourites", [...next])
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function useFavourites(): [Set<string>, (slug: string) => void] {
  return [useSyncExternalStore(subscribe, () => (favourites ??= savedFavourites()), () => none), toggleFavourite]
}

let lastVisit: string | null | undefined

/** When the visitor was here before this visit, and null the first time. Stays the same until the tab is closed. */
function readLastVisit() {
  try {
    const kept = sessionStorage.getItem("last-visit")
    if (kept !== null) return kept || null
    const before = readStore<unknown>("last-visit", null)
    const last = typeof before === "string" ? before : null
    sessionStorage.setItem("last-visit", last ?? "")
    writeStore("last-visit", new Date().toISOString())
    return last
  } catch {
    return null
  }
}

const never = () => () => {}
export function useLastVisit(): string | null {
  return useSyncExternalStore(never, () => (lastVisit === undefined ? (lastVisit = readLastVisit()) : lastVisit), () => null)
}
