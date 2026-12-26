import { expect, test, vi } from "vitest"
import { filterEntries, inOrder, isNew, neighbours, newSince, related, type Brief } from "../lib/catalogue.ts"
import { readStore, writeStore } from "../lib/store.ts"

const at = (slug: string, category: Brief["category"], added: string): Brief => ({ slug, name: slug.toUpperCase(), category, added, description: "" })
const all = [
  at("a", "backgrounds", "2026-01-01T00:00:00Z"),
  at("b", "animations", "2026-03-01T00:00:00Z"),
  at("c", "backgrounds", "2026-02-01T00:00:00Z"),
  at("d", "backgrounds", "2026-04-01T00:00:00Z"),
  at("e", "backgrounds", "2026-05-01T00:00:00Z"),
]
const slugs = (list: Brief[]) => list.map((e) => e.slug).join("")

test("newest first, or by name", () => {
  expect(slugs(filterEntries(all, {}))).toBe("edbca")
  expect(slugs(filterEntries(all, { sort: "name" }))).toBe("abcde")
})
test("search looks at the name, description and category, in any order", () => {
  expect(slugs(filterEntries(all, { q: " Back " }))).toBe("edca")
  expect(slugs(filterEntries([{ ...all[0], name: "Glow Ring" }, all[1]], { q: "ring glow" }))).toBe("a")
  expect(filterEntries(all, { q: "nothing here" })).toEqual([])
})
test("an unknown category or sorting is ignored", () => {
  expect(slugs(filterEntries(all, { category: "gone", sort: "odd" }))).toBe("edbca")
  expect(slugs(filterEntries(all, { category: "animations" }))).toBe("b")
})
test("favourites only", () => expect(slugs(filterEntries(all, { favourites: new Set(["a", "zz"]) }))).toBe("a"))
test("new lasts 30 days", () => {
  expect(isNew("2026-01-01T00:00:00Z", Date.parse("2026-01-30T00:00:00Z"))).toBe(true)
  expect(isNew("2026-01-01T00:00:00Z", Date.parse("2026-02-01T00:00:00Z"))).toBe(false)
})
test("new since the last visit, and nothing on a first visit", () => {
  expect(slugs(newSince(all, "2026-03-15T00:00:00Z"))).toBe("de")
  expect(newSince(all, null)).toEqual([])
})
test("previous and next follow the sidebar", () => {
  expect(slugs(inOrder(all))).toBe("bedca")
  expect(neighbours(all, "b")).toEqual({ previous: undefined, next: all[4] })
  expect(neighbours(all, "a")).toEqual({ previous: all[2], next: undefined })
})
test("related are at most three from the same category", () => {
  expect(slugs(related(all, "a"))).toBe("edc")
  expect(related(all, "b")).toEqual([])
})
test("storage that is broken or blocked never throws", () => {
  vi.stubGlobal("localStorage", { getItem: () => "{oops", setItem: () => {} })
  expect(readStore("x", 5)).toBe(5)
  vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked") }, setItem: () => { throw new Error("full") } })
  expect(readStore("x", 5)).toBe(5)
  expect(() => writeStore("x", 1)).not.toThrow()
  vi.unstubAllGlobals()
})
