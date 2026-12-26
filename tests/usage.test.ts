import { describe, expect, test } from "vitest"
import { join } from "node:path"
import { deriveControls, setPath } from "../lib/controls.ts"
import { changedProps, installCommand, promptText, usageCode } from "../lib/usage.ts"
import { scan } from "../scripts/scan/index.ts"
import type { Entry, Prop } from "../lib/types.ts"

const prop = (path: string, kind: Prop["kind"], rest: Partial<Prop> = {}): Prop => ({ path, kind, type: kind, required: false, ...rest })
const ring = (await scan(join(import.meta.dirname, "../components"), { added: {}, now: "2026-12-26T00:00:00.000Z" })).entries.find((e) => e.slug === "spectrum-ring")!
const entry = (rest: Partial<Entry>): Entry => ({ ...ring, exportName: "Box", height: undefined, props: [], controls: [], needs: [], files: [{ name: "Box.tsx", code: "code" }], ...rest })

describe("which settings are offered", () => {
  test.each([
    [2, 0, 4],
    [0, 0, 1],
    [-3, -6, 0],
  ])("a number that starts at %d goes from %d to %d", (value, min, max) => {
    expect(deriveControls([prop("size", "number", { default: value })])).toMatchObject([{ kind: "number", default: value, min, max }])
  })

  test("whole numbers from 5 up move in whole steps", () => {
    expect(deriveControls([prop("count", "number", { default: 12 })])).toMatchObject([{ step: 1 }])
  })

  test("nothing is offered when the starting value is unknown", () => {
    expect(deriveControls([prop("size", "number"), prop("text", "text"), prop("look.on", "boolean"), prop("tone", "choice", { options: ["a"] })])).toEqual([])
  })

  test("an on/off prop without a default starts off", () => {
    expect(deriveControls([prop("loop", "boolean")])).toMatchObject([{ kind: "boolean", default: false }])
  })

  test("functions, styling, children and refs are left out", () => {
    const names = ["className", "style", "children", "ref"]
    expect(deriveControls([prop("onDone", "function"), ...names.map((n) => prop(n, "text", { default: "x" }))])).toEqual([])
  })

  test("meta.ts sets limits, or hides a setting", () => {
    const props = [prop("size", "number", { default: 2 }), prop("loop", "boolean")]
    const controls = deriveControls(props, { controls: { size: { min: 1, max: 9, step: 0.5, unit: "px", label: "How big" }, loop: false } })
    expect(controls).toEqual([{ path: "size", kind: "number", label: "How big", unit: "px", default: 2, min: 1, max: 9, step: 0.5 }])
  })

  test("a sample value from meta.ts is the starting value", () => {
    expect(deriveControls([prop("text", "text", { required: true })], { props: { text: "Hi" } })).toMatchObject([{ default: "Hi" }])
  })

  test("Spectrum Ring offers its seven settings", () => {
    expect(ring.controls.map((c) => c.label)).toEqual(["Dark background", "Glow", "Fine lines", "Rotation speed", "Colour flow speed", "Ring thickness", "Palette"])
  })
})

test("setPath copies instead of changing", () => {
  const before = { settings: { a: 1, b: 2 } }
  expect(setPath(before, "settings.a", 5)).toEqual({ settings: { a: 5, b: 2 } })
  expect(setPath({}, "settings.a", 5)).toEqual({ settings: { a: 5 } })
  expect(before).toEqual({ settings: { a: 1, b: 2 } })
})

describe("copied code", () => {
  test("untouched settings are not written, and a component that fills its container gets a height", () => {
    expect(usageCode(ring, {})).toBe(`import { SpectrumRing } from "./SpectrumRing"

export default function Example() {
  return (
    <div style={{ height: "24rem" }}>
      <SpectrumRing />
    </div>
  )
}
`)
  })

  test("only what changed is written", () => {
    const code = usageCode(ring, { settings: { palette: "Ember", width: 100 } })
    expect(code).toContain(`<SpectrumRing settings={{ palette: "Ember" }} />`)
  })

  test("changing one field keeps the rest of an object default", () => {
    const props = [prop("look", "object", { default: { size: 2, tone: "red" } }), prop("look.size", "number", { default: 2 })]
    const box = entry({ props, controls: deriveControls(props) })
    expect(changedProps(box, { look: { size: 3 } })).toEqual({ look: { size: 3, tone: "red" } })
    expect(usageCode(box, { look: { size: 3 } })).toContain(`<Box look={{ size: 3, tone: "red" }} />`)
    expect(changedProps(box, { look: { size: 2 } })).toEqual({})
  })

  test("text with quotes, braces and new lines stays valid", () => {
    const box = entry({ controls: deriveControls([prop("text", "text", { default: "x" })]) })
    expect(usageCode(box, { text: `say "hi" {now}\n` })).toContain(String.raw`<Box text={"say \"hi\" {now}\n"} />`)
    expect(usageCode(box, { text: "plain" })).toContain(`<Box text="plain" />`)
  })

  test("switches, numbers and sample values", () => {
    const box = entry({
      isDefault: true,
      initial: { items: [{ title: "One" }] },
      controls: deriveControls([prop("loop", "boolean"), prop("glow", "boolean", { default: true }), prop("size", "number", { default: 2 })]),
    })
    const code = usageCode(box, { loop: true, glow: false, size: 3 })
    expect(code).toContain(`import Box from "./Box"`)
    expect(code).toContain(`<Box items={[{ title: "One" }]} loop glow={false} size={3} />`)
  })

  test("the install command lists packages, or is absent", () => {
    expect(installCommand(ring)).toBeNull()
    expect(installCommand(entry({ packages: [{ name: "gsap", version: "3.1.0" }, { name: "three", version: "0.1.0" }] }))).toBe("npm install gsap three")
  })

  test("Copy for AI has everything needed", () => {
    const text = promptText(entry({ packages: [{ name: "gsap", version: "3.1.0" }], needs: ["Tailwind CSS 4"], files: [{ name: "Box.tsx", code: "THE CODE" }, { name: "a.png", code: null }] }), {})
    for (const part of ["THE CODE", "npm install gsap", "Tailwind CSS 4", "a.png", "<Box />", "Not for resale as a component library."]) expect(text).toContain(part)
  })
})
