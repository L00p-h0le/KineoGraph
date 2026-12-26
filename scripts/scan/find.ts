import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { builtinModules } from "node:module"
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path"
import ts from "typescript"
import { categories, type Category, type Problem } from "../../lib/types.ts"

export type Found = {
  category: Category
  /** Folder name, or file name without its extension for a loose component. */
  name: string
  slug: string
  dir: string
  /** The main file, then everything it uses, in the order it is imported. */
  files: string[]
  packages: { name: string; version: string }[]
  metaFile?: string
}

const text = /\.(tsx?|jsx?|mjs|css|glsl|vert|frag|wgsl|json|svg|txt)$/
export const isText = (file: string) => text.test(file)
export const kebab = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
export const plain = (name: string) => name.replace(/[^A-Za-z0-9]/g, "").toLowerCase()
const bare = (file: string) => basename(file, extname(file))
const ignored = /(^|[\\/])(meta\.ts|[^\\/]+\.(meta\.ts|test\.tsx?|stories\.tsx|d\.ts)|\.[^\\/]*)$/

class Stop extends Error {
  file: string
  constructor(file: string, message: string) {
    super(message)
    this.file = file
  }
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const path = join(dir, item.name)
    return item.isDirectory() ? walk(path) : [path]
  })
}

/** Stylesheets, fonts and pictures a stylesheet uses. Written "./x", or as a package name for `@import "tailwindcss"`. */
function importsOfCss(file: string) {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")
  const beside = (spec: string) => (spec.startsWith(".") ? spec : `./${spec}`)
  const sheets = [...css.matchAll(/@import\s+["']([^"']+)["']/g)].map(([, spec]) => (resolveLocal(file, beside(spec)) ? beside(spec) : spec))
  const urls = [...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]*))\s*\)/g)].map((m) => beside((m[1] ?? m[2] ?? m[3]).trim()))
  // Not files of the component: data:, https:, //host, /from-the-site and #inside-an-svg.
  return [...sheets, ...urls].filter((spec) => !/^(\.\/)?([a-z][a-z+.-]*:|\/|#|$)/i.test(spec))
}

function importsOf(file: string) {
  if (file.endsWith(".css")) return importsOfCss(file)
  if (!/\.(tsx?|jsx?|mjs)$/.test(file)) return []
  return ts.preProcessFile(readFileSync(file, "utf8"), true, true).importedFiles.map((i) => i.fileName)
}

function resolveLocal(from: string, spec: string) {
  const base = resolve(dirname(from), spec.replace(/[?#].*$/, ""))
  const tries = ["", ".tsx", ".ts", ".jsx", ".js", "/index.tsx", "/index.ts"].map((end) => base + end)
  return tries.find((path) => existsSync(path) && statSync(path).isFile())
}

function findPackage(file: string, spec: string) {
  const name = spec.split("/").slice(0, spec.startsWith("@") ? 2 : 1).join("/")
  if (name === "react" || name === "react-dom" || builtinModules.includes(name)) return
  for (let dir = dirname(file); ; dir = dirname(dir)) {
    const path = join(dir, "node_modules", name, "package.json")
    if (existsSync(path)) return { name, version: JSON.parse(readFileSync(path, "utf8")).version as string }
    if (dir === dirname(dir)) throw new Stop(file, `It uses "${name}", which is not installed. Run: npm install ${name}`)
  }
}

/** Follows imports from the main file. Throws when the copied code would be incomplete. */
function collect(main: string, dir: string) {
  const files: string[] = []
  const packages = new Map<string, { name: string; version: string }>()
  const visit = (file: string) => {
    if (files.includes(file)) return
    files.push(file)
    for (const spec of importsOf(file)) {
      if (/^(@|~)\//.test(spec)) throw new Stop(file, `It imports "${spec}", which is outside the component's own files. Copy that file in beside it.`)
      if (!spec.startsWith(".")) {
        const found = findPackage(file, spec)
        if (found) packages.set(found.name, found)
        continue
      }
      const path = resolveLocal(file, spec)
      if (relative(dir, resolve(dirname(file), spec)).startsWith(".."))
        throw new Stop(file, `It imports "${spec}", which is outside the component's own files. Copy that file in beside it.`)
      if (!path) throw new Stop(file, `It imports "${spec}", which was not found.`)
      visit(path)
    }
  }
  visit(main)
  return { files, packages: [...packages.values()] }
}

/** The .tsx files that no other file imports. */
function mains(files: string[]) {
  const imported = new Set(
    files.flatMap((file) => importsOf(file).filter((s) => s.startsWith(".")).map((s) => resolveLocal(file, s))),
  )
  return files.filter((file) => file.endsWith(".tsx") && !imported.has(file))
}

export function findComponents(root: string): { found: Found[]; problems: Problem[] } {
  const found: Found[] = []
  const problems: Problem[] = []

  for (const category of Object.keys(categories) as Category[]) {
    const base = join(root, category)
    if (!existsSync(base)) continue
    const report = (name: string, file: string, message: string) =>
      problems.push({ category, name, file: relative(root, file).split(sep).join("/"), message })
    const add = (name: string, dir: string, main: string, metaFile: string) => {
      try {
        const { files, packages } = collect(main, dir)
        found.push({ category, name, slug: kebab(name), dir, files, packages, metaFile: existsSync(metaFile) ? metaFile : undefined })
        return files
      } catch (error) {
        if (!(error instanceof Stop)) throw error
        report(name, error.file, error.message)
        return [main]
      }
    }

    const items = readdirSync(base, { withFileTypes: true }).filter((item) => !item.name.startsWith("."))

    for (const item of items.filter((i) => i.isDirectory())) {
      const dir = join(base, item.name)
      const all = walk(dir).filter((file) => !ignored.test(file))
      if (!all.some((file) => file.endsWith(".tsx"))) {
        report(item.name, dir, "There is no .tsx file in this folder. The component itself has to be a .tsx file.")
        continue
      }
      const roots = mains(all)
      const matching = (roots.length ? roots : all).filter((file) => plain(bare(file)) === plain(item.name))
      const main = roots.length === 1 ? roots[0] : matching.length === 1 ? matching[0] : undefined
      if (main) add(item.name, dir, main, join(dir, "meta.ts"))
      else
        report(item.name, dir, `It could be any of these: ${roots.map((f) => basename(f)).join(", ")}. Name one after the folder, or give each its own folder.`)
    }

    const loose = items.filter((i) => i.isFile()).map((i) => join(base, i.name)).filter((file) => !ignored.test(file))
    const used = new Set<string>()
    for (const main of mains(loose)) {
      for (const file of add(bare(main), base, main, join(base, `${bare(main)}.meta.ts`))) used.add(file)
    }
    // A component that failed has not claimed its files, so only complain when nothing failed here.
    if (!problems.some((p) => p.category === category))
      for (const file of loose.filter((f) => !used.has(f) && /\.tsx?$/.test(f)))
        report(bare(file), file, "No component uses this file. The component itself has to be a .tsx file.")
  }
  return { found, problems }
}
