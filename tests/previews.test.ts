import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeEach, expect, test } from "vitest"
import type { Entry } from "../lib/types.ts"
import { ownClip, previewHash, previewProblems } from "../scripts/previews.ts"

const root = mkdtempSync(join(tmpdir(), "previews-"))
const clips = join(root, "public")
const entry = { slug: "glow", name: "Glow", hash: "abc", importPath: "backgrounds/glow/Glow" } as Entry
const loose = { ...entry, importPath: "backgrounds/Glow" } as Entry
const put = (file: string, text = "x") => { mkdirSync(join(root, file, ".."), { recursive: true }); writeFileSync(join(root, file), text) }
const record = () => ["landscape.webp", "landscape.mp4", "portrait.webp", "portrait.mp4"].forEach((f) => put(`public/glow/${f}`))
const check = (previews: object) => previewProblems([entry], previews as never, root, clips)

afterAll(() => rmSync(root, { recursive: true, force: true }))
beforeEach(() => rmSync(root, { recursive: true, force: true }))

test("an up-to-date preview passes", () => {
  record()
  expect(check({ glow: { hash: "abc", ok: true } })).toEqual([])
})
test("a missing preview, or one whose files are gone, fails", () => {
  expect(check({})[0]).toMatch(/Glow.*no preview/)
  expect(check({ glow: { hash: "abc", ok: true } })[0]).toMatch(/Glow.*no preview/)
})
test("a preview from before the component changed fails", () => {
  record()
  expect(check({ glow: { hash: "old", ok: true } })[0]).toMatch(/Glow.*changed/)
})
test("a component that crashed while recording fails with its error", () => {
  expect(check({ glow: { hash: "abc", ok: false, error: "Boom" } })[0]).toMatch(/Glow.*Boom/)
})
test("the owner's own clip is found, and changing it makes the preview old", () => {
  expect(ownClip(entry, root)).toBeUndefined()
  expect(previewHash(entry, root)).toBe("abc")
  put("backgrounds/glow/preview.mp4", "one")
  const first = previewHash(entry, root)
  put("backgrounds/glow/preview.mp4", "two")
  expect(ownClip(entry, root)).toBe(join(root, "backgrounds/glow/preview.mp4"))
  expect(previewHash(entry, root)).not.toBe(first)
})
test("a loose component's clip carries its name, so it is not used for its neighbours", () => {
  put("backgrounds/preview.mp4")
  expect(ownClip(loose, root)).toBeUndefined()
  put("backgrounds/Glow.preview.mp4")
  expect(ownClip(loose, root)).toBe(join(root, "backgrounds/Glow.preview.mp4"))
})
test("recorded clips say which colours they use, or browsers guess wrong and show them duller", () => {
  const recorded = globSync("public/previews/*/*.mp4", { cwd: join(import.meta.dirname, "..") })
  expect(recorded.length).toBeGreaterThan(0)
  const bt709 = Buffer.from("colrnclx\0\x01\0\x01\0\x01", "latin1")
  expect(recorded.filter((file) => !readFileSync(join(import.meta.dirname, "..", file)).includes(bt709))).toEqual([])
})
