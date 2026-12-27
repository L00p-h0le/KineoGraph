import { afterAll, describe, expect, test } from "vitest"
import { createHash } from "node:crypto"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { scan } from "../scripts/scan/index.ts"

// Inside the project so React's types resolve.
const tmp = join(import.meta.dirname, ".tmp")
const now = "2026-12-26T10:00:00.000Z"
let count = 0

function project(files: Record<string, string>) {
  const root = join(tmp, String(count++))
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), text)
  }
  return root
}
const read = (files: Record<string, string>, added = {}) => scan(project(files), { added, now })
const only = async (files: Record<string, string>) => {
  const { entries, problems } = await read(files)
  expect(problems).toEqual([])
  expect(entries).toHaveLength(1)
  return entries[0]
}
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

const ring = join(import.meta.dirname, "../components/backgrounds/spectrum-ring")
const ringFiles = {
  "SpectrumRing.tsx": readFileSync(join(ring, "SpectrumRing.tsx"), "utf8"),
  "renderer.ts": readFileSync(join(ring, "renderer.ts"), "utf8"),
}
const under = (dir: string, files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([k, v]) => [`${dir}/${k}`, v]))
const box = (props: string, body = "") => `export function Box(${props}) { ${body} return <div /> }`

describe("Spectrum Ring's untouched files", () => {
  test("a folder and loose files give the same component", async () => {
    const folder = await only(under("backgrounds/spectrum-ring", ringFiles))
    const loose = await only(under("backgrounds", ringFiles))
    expect(folder.slug).toBe("spectrum-ring")
    expect(folder.name).toBe("Spectrum Ring")
    expect(folder.category).toBe("backgrounds")
    expect(folder.files.map((f) => f.name)).toEqual(["SpectrumRing.tsx", "renderer.ts"])
    for (const key of ["slug", "name", "props", "files", "exportName"] as const) expect(loose[key]).toEqual(folder[key])
  })

  test("props, choices and defaults are read from the types", async () => {
    const { props, exportName, isDefault, packages } = await only(under("backgrounds/spectrum-ring", ringFiles))
    const prop = (path: string) => props.find((p) => p.path === path)
    expect([exportName, isDefault, packages]).toEqual(["SpectrumRing", false, []])
    expect(prop("className")).toMatchObject({ kind: "text", default: "h-full", required: false })
    expect(prop("controls")).toMatchObject({ kind: "boolean", default: false })
    expect(prop("onSettingsChange")).toMatchObject({ kind: "function" })
    expect(prop("settings")).toMatchObject({ kind: "object" })
    expect(prop("settings.width")).toMatchObject({ kind: "number" })
    expect(prop("settings.palette")).toMatchObject({
      kind: "choice",
      options: ["Spectrum", "Lagoon", "Ember", "Iris", "Glacier"],
    })
  })
})

describe("ways of writing a component", () => {
  test.each([
    ["default export", `export default function Box({ size = 2 }: { size?: number }) { return <i>{size}</i> }`],
    ["forwardRef", `import { forwardRef } from "react"\nexport const Box = forwardRef<HTMLDivElement, { size?: number }>(function Box({ size = 2 }, ref) { return <div ref={ref}>{size}</div> })`],
    ["memo", `import { memo } from "react"\nexport const Box = memo(function Box({ size = 2 }: { size?: number }) { return <i>{size}</i> })`],
    ["arrow function", `export const Box = ({ size = 2 }: { size?: number }) => <i>{size}</i>`],
    ["defaults in the body", `export function Box(props: { size?: number }) { const { size = 2 } = props; return <i>{size}</i> }`],
    ["separate default export", `function Box({ size = 2 }: { size?: number }) { return <i>{size}</i> }\nexport default Box`],
  ])("%s", async (_, code) => {
    const entry = await only({ "animations/box/Box.tsx": code })
    expect(entry.name).toBe("Box")
    expect(entry.props.filter((p) => p.path !== "ref")).toMatchObject([{ path: "size", kind: "number", default: 2 }])
  })

  test("a component with no props", async () => {
    expect((await only({ "animations/box/Box.tsx": box("") })).props).toEqual([])
  })

  test("comments become descriptions", async () => {
    const entry = await only({ "animations/box/Box.tsx": box("{ size = 2 }: {\n  /** How big it is. */\n  size?: number\n}") })
    expect(entry.props[0].description).toBe("How big it is.")
  })

  test("negative, text, on/off and list defaults", async () => {
    const entry = await only({
      "animations/box/Box.tsx": box(`{ a = -3, b = "x", c = true, d = ["#fff"] }: { a?: number; b?: string; c?: boolean; d?: string[] }`),
    })
    expect(entry.props.map((p) => p.default)).toEqual([-3, "x", true, ["#fff"]])
  })

  test("only a button's own props are listed", async () => {
    const entry = await only({
      "micro-interactions/glow-button/GlowButton.tsx": `import type { ButtonHTMLAttributes } from "react"
type Props = ButtonHTMLAttributes<HTMLButtonElement> & { glow?: boolean; strength?: number }
export function GlowButton({ glow = true, strength = 1, ...rest }: Props) { return <button data-glow={glow} data-s={strength} {...rest} /> }`,
    })
    expect(entry.props.map((p) => p.path)).toEqual(["glow", "strength"])
    expect(entry.inheritsHtml).toBe(true)
  })
})

describe("files and packages", () => {
  test("helper components in the folder are not the main one", async () => {
    const entry = await only({
      "animations/card-stack/CardStack.tsx": `import { Card } from "./Card"\nimport "./card.css"\nexport function CardStack() { return <Card /> }`,
      "animations/card-stack/Card.tsx": `export function Card() { return <i /> }`,
      "animations/card-stack/card.css": `i { color: red }`,
    })
    expect(entry.exportName).toBe("CardStack")
    expect(entry.files.map((f) => f.name).sort()).toEqual(["Card.tsx", "CardStack.tsx", "card.css"])
  })

  test("loose components in one category can share files", async () => {
    const { entries, problems } = await read({
      "hairline/Bend.tsx": `import { Figure } from "./Figure"\nexport const Bend = () => <Figure />`,
      "hairline/Fold.tsx": `import { Figure } from "./Figure"\nexport const Fold = () => <Figure />`,
      "hairline/Figure.tsx": `import "./engine"\nexport function Figure() { return <i /> }`,
      "hairline/engine.ts": `export {}`,
    })
    expect(problems).toEqual([])
    expect(entries.map((e) => [e.category, e.name, e.files.map((f) => f.name)])).toEqual([
      ["hairline", "Bend", ["Bend.tsx", "Figure.tsx", "engine.ts"]],
      ["hairline", "Fold", ["Fold.tsx", "Figure.tsx", "engine.ts"]],
    ])
  })

  test("pictures are listed without their contents", async () => {
    const entry = await only({
      "animations/box/Box.tsx": `import photo from "./photo.png"\nexport function Box() { return <img src={photo.src} alt="" /> }`,
      "animations/box/photo.png": "binary",
    })
    expect(entry.files).toContainEqual({ name: "photo.png", code: null })
  })

  test("packages are listed with their version, without React", async () => {
    const entry = await only({
      "animations/box/Box.tsx": `import { useState } from "react"\nimport { bundledThemes } from "shiki/themes"\nexport function Box() { useState(bundledThemes); return <i /> }`,
    })
    expect(entry.packages).toEqual([{ name: "shiki", version: expect.stringMatching(/^\d+\./) }])
  })

  test("the hash of a component with a subfolder is the same on Windows and Linux", async () => {
    const files = { "Box.tsx": `import { n } from "./lib/n"\nexport const Box = () => <i>{n}</i>`, "lib/n.ts": "export const n = 1" }
    const hash = createHash("sha256")
    for (const [name, code] of Object.entries(files)) hash.update(name).update(code)
    expect((await only(under("animations/box", files))).hash).toBe(hash.digest("hex").slice(0, 16))
  })
  test("what a stylesheet uses comes along", async () => {
    const entry = await only(under("animations/box", {
      "Box.tsx": `import "./box.css"\nexport const Box = () => <i />`,
      "box.css": `@import "./base.css"; /* url(./gone.png) */
        @font-face { src: url("./fonts/a.woff2?v=1#x") format("woff2"), url('b.woff') }
        i { background: url(paper.png), url("data:image/svg+xml,%3Csvg/%3E"), url(https://example.com/x.png), url(#clip), url(/site.png) }`,
      "base.css": "b {}", "fonts/a.woff2": "x", "b.woff": "x", "paper.png": "x",
    }))
    expect(entry.files.map((f) => f.name).toSorted()).toEqual(["Box.tsx", "b.woff", "base.css", "box.css", "fonts/a.woff2", "paper.png"])
  })
  test("line endings do not change the hash, but the code does", async () => {
    const code = "export function Box() {\n  return <i />\n}\n"
    const hash = async (text: string) => (await only({ "animations/box/Box.tsx": text })).hash
    expect(await hash(code.replaceAll("\n", "\r\n"))).toBe(await hash(code))
    expect(await hash(code.replace("<i />", "<b />"))).not.toBe(await hash(code))
  })
})

describe("meta.ts", () => {
  test("overrides what was read, and is not part of the copied code", async () => {
    const entry = await only({
      "animations/box/Box.tsx": box("{ text }: { text: string }"),
      "animations/box/meta.ts": `import type { Meta } from "@/lib/types"\nexport default { name: "Big Box", description: "A box.", props: { text: "Hi" }, background: "#fff" } satisfies Meta`,
    })
    expect(entry).toMatchObject({ name: "Big Box", description: "A box.", initial: { text: "Hi" }, background: "#fff" })
    expect(entry.files.map((f) => f.name)).toEqual(["Box.tsx"])
  })

  test("can use a picture from the folder", async () => {
    const entry = await only({
      "animations/box/Box.tsx": box("{ src }: { src: string }"),
      "animations/box/meta.ts": `import photo from "./photo.png"\nexport default { props: { src: photo.src } }`,
      "animations/box/photo.png": "binary",
    })
    expect(entry.initial).toEqual({ src: "/photo.png" })
  })

  test("a loose component has its own meta file", async () => {
    const entry = await only({ "animations/Box.tsx": box(""), "animations/Box.meta.ts": `export default { description: "Loose." }` })
    expect(entry.description).toBe("Loose.")
  })
})

test("a component keeps the date it was first seen", async () => {
  const files = { "animations/box/Box.tsx": box(""), "animations/lid/Lid.tsx": box("").replace("Box", "Lid") }
  const { entries } = await read(files, { box: "2026-01-01T00:00:00.000Z" })
  expect(Object.fromEntries(entries.map((e) => [e.slug, e.added]))).toEqual({ box: "2026-01-01T00:00:00.000Z", lid: now })
})

describe("problems name the file and keep the rest working", () => {
  test.each([
    ["no component", { "animations/bad/Bad.tsx": `export const size = 2` }, "Bad.tsx", /no component/i],
    ["only .ts files", { "animations/bad/bad.ts": `export const size = 2` }, "bad", /no \.tsx file/i],
    ["two possible main files", { "animations/bad/One.tsx": box("").replace("Box", "One"), "animations/bad/Two.tsx": box("").replace("Box", "Two") }, "bad", /One\.tsx.*Two\.tsx/],
    ["two possible exports", { "animations/bad/Bad.tsx": `export const One = () => <i />\nexport const Two = () => <i />` }, "Bad.tsx", /One.*Two/],
    ["a required prop without a value", { "animations/bad/Bad.tsx": box("{ text }: { text: string }").replace("Box", "Bad") }, "Bad.tsx", /"text".*meta\.ts/],
    ["an import from outside", { "animations/bad/Bad.tsx": `import { x } from "../../shared"\nexport const Bad = () => <i>{x}</i>`, "shared.ts": "export const x = 1" }, "Bad.tsx", /\.\.\/\.\.\/shared.*outside/],
    ["a stylesheet using something outside", { "animations/bad/Bad.tsx": `import "./bad.css"\nexport const Bad = () => <i />`, "animations/bad/bad.css": `@import "../../tokens.css";`, "tokens.css": "" }, "bad.css", /\.\.\/\.\.\/tokens\.css.*outside/],
    ["a stylesheet using something missing", { "animations/bad/Bad.tsx": `import "./bad.css"\nexport const Bad = () => <i />`, "animations/bad/bad.css": "i { background: url(gone.png) }" }, "bad.css", /gone\.png.*not found/],
    ["a site alias", { "animations/bad/Bad.tsx": `import { x } from "@/lib/x"\nexport const Bad = () => <i>{x}</i>` }, "Bad.tsx", /@\/lib\/x.*outside/],
    ["a missing file", { "animations/bad/Bad.tsx": `import "./gone.css"\nexport const Bad = () => <i />` }, "Bad.tsx", /\.\/gone\.css.*not found/],
    ["a missing package", { "animations/bad/Bad.tsx": `import x from "@acme/not-here/sub"\nexport const Bad = () => <i>{x}</i>` }, "Bad.tsx", /npm install @acme\/not-here/],
    ["a broken meta file", { "animations/bad/Bad.tsx": `export const Bad = () => <i />`, "animations/bad/meta.ts": "export default {" }, "meta.ts", /could not be read/],
  ])("%s", async (_, files, file, message) => {
    const { entries, problems } = await read({ ...files, "backgrounds/good/Good.tsx": box("").replace("Box", "Good") } as Record<string, string>)
    expect(entries.map((e) => e.slug)).toEqual(["good"])
    expect(problems).toHaveLength(1)
    expect(problems[0].file).toContain(file)
    expect(problems[0].message).toMatch(message)
  })

  test("two components with the same link", async () => {
    const { entries, problems } = await read({ "animations/box/Box.tsx": box(""), "backgrounds/box/Box.tsx": box("") })
    expect(entries).toHaveLength(1)
    expect(problems[0].message).toMatch(/\/components\/box.*animations/)
  })
})
