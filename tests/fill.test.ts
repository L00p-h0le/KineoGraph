import { describe, expect, test } from "vitest"
import { fillBook } from "../lib/book/fill"

const some = (n: number) => Array.from({ length: n }, (_, i) => ({ slug: `c${i}`, added: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() }))
const count = (sheets: ({ slug: string } | null)[]) => {
  const counts: Record<string, number> = {}
  for (const sheet of sheets) if (sheet) counts[sheet.slug] = (counts[sheet.slug] ?? 0) + 1
  return counts
}

describe("fillBook", () => {
  test("one component is every fourth sheet", () => {
    const sheets = fillBook(some(1))
    expect(sheets).toHaveLength(48)
    expect(sheets.flatMap((sheet, i) => (sheet ? [i % 4] : []))).toEqual(Array(12).fill(0))
  })
  test("three components share those sheets evenly", () => {
    expect(count(fillBook(some(3)))).toEqual({ c0: 4, c1: 4, c2: 4 })
  })
  test("eleven components all appear, still among patterns", () => {
    const sheets = fillBook(some(11))
    expect(Object.keys(count(sheets))).toHaveLength(11)
    expect(sheets.filter((sheet) => !sheet)).toHaveLength(36)
  })
  test("twelve components leave no patterns", () => {
    expect(count(fillBook(some(12)))).toEqual(Object.fromEntries(some(12).map(({ slug }) => [slug, 4])))
  })
  test("of sixty components the newest 48 are shown, newest first", () => {
    const sheets = fillBook(some(60))
    expect(sheets.map((sheet) => sheet?.slug)).toEqual(some(60).reverse().slice(0, 48).map(({ slug }) => slug))
  })
  test("no components leaves only patterns", () => {
    expect(fillBook([])).toEqual(Array(48).fill(null))
  })
})
