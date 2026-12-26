import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { deriveControls } from "../../lib/controls.ts"
import type { Entry, Meta, Problem, Registry } from "../../lib/types.ts"
import { findComponents, isText } from "./find.ts"
import { readMeta } from "./meta.ts"
import { createProgram, readProps } from "./props.ts"
import { previewProblems } from "../previews.ts"

const project = join(import.meta.dirname, "../..")
const slashes = (path: string) => path.split(sep).join("/")
const words = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
const textOf = (file: string) => readFileSync(file, "utf8").replaceAll("\r\n", "\n")

export async function scan(root: string, { added, now }: { added: Record<string, string>; now: string }): Promise<Registry> {
  const { found, problems } = findComponents(root)
  const program = createProgram(found.map((f) => f.files[0]))
  const entries: Entry[] = []

  for (const item of found) {
    const report = (file: string, message: string): Problem =>
      ({ category: item.category, name: item.name, file: slashes(relative(root, file)), message })
    const main = item.files[0]

    let meta: Meta = {}
    if (item.metaFile) {
      try {
        meta = readMeta(item.metaFile)
      } catch (error) {
        problems.push(report(item.metaFile, `This file could not be read: ${(error as Error).message}`))
        continue
      }
    }
    const read = readProps(program, main, item.name)
    if ("error" in read) {
      problems.push(report(main, read.error))
      continue
    }
    const missing = read.props.filter((p) => p.required && !p.path.includes(".") && !(p.path in (meta.props ?? {})))
    if (missing.length) {
      const names = missing.map((p) => `"${p.path}"`).join(", ")
      problems.push(report(main, `It needs a value for ${names}. Add it under "props" in a meta.ts beside the component.`))
      continue
    }
    const twin = entries.find((e) => e.slug === item.slug)
    if (twin) {
      problems.push(report(main, `Its link, /components/${item.slug}, is already used by the one in ${twin.category}. Rename one of them.`))
      continue
    }

    const hash = createHash("sha256")
    for (const file of [...item.files, ...(item.metaFile ? [item.metaFile] : [])])
      hash.update(slashes(relative(item.dir, file))).update(isText(file) ? textOf(file) : readFileSync(file))

    entries.push({
      slug: item.slug,
      name: meta.name ?? words(read.exportName),
      description: meta.description ?? "",
      category: item.category,
      added: added[item.slug] ?? now,
      exportName: read.exportName,
      isDefault: read.isDefault,
      importPath: slashes(relative(root, main)).replace(/\.tsx$/, ""),
      files: item.files.map((file) => ({ name: slashes(relative(item.dir, file)), code: isText(file) ? textOf(file) : null })),
      packages: item.packages,
      props: read.props,
      inheritsHtml: read.inheritsHtml,
      controls: deriveControls(read.props, meta),
      initial: JSON.parse(JSON.stringify(meta.props ?? {})),
      background: meta.background ?? "#0d0d0e",
      // Backgrounds fill whatever holds them, so they need a height to be seen.
      height: meta.height ?? (item.category === "backgrounds" ? "24rem" : undefined),
      needs: meta.needs ?? [],
      hash: hash.digest("hex").slice(0, 16),
    })
  }
  return { entries, problems }
}

/** The site imports components through this file, so each page only loads its own. */
function loaders({ entries }: Registry, metaFiles: Map<string, string>) {
  const lines = entries.map((e) => {
    const component = `import("../components/${e.importPath}").then((m) => m.${e.isDefault ? "default" : e.exportName})`
    const meta = metaFiles.get(e.slug)
    return `  "${e.slug}": () => Promise.all([${component}, ${meta ? `import("../components/${meta}").then((m) => m.default)` : "{}"}]),`
  })
  return `// Written by scripts/scan. Do not edit.
import type { ComponentType } from "react"
import type { Meta } from "@/lib/types"

export const loaders = {
${lines.join("\n")}
} as unknown as Record<string, () => Promise<[ComponentType<Record<string, unknown>>, Meta]>>
`
}

/** Writes only when something changed, so the development server does not reload for nothing. */
function write(file: string, text: string) {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return
  mkdirSync(join(file, ".."), { recursive: true })
  writeFileSync(file, text)
}

export async function scanProject(): Promise<Registry> {
  const root = join(project, "components")
  const addedFile = join(project, "data/added.json")
  const added = existsSync(addedFile) ? JSON.parse(readFileSync(addedFile, "utf8")) : {}
  const registry = await scan(root, { added, now: new Date().toISOString() })
  const metaFiles = new Map(
    findComponents(root).found.flatMap((f) => (f.metaFile ? [[f.slug, slashes(relative(root, f.metaFile)).replace(/\.ts$/, "")]] : [])),
  )
  write(addedFile, JSON.stringify({ ...added, ...Object.fromEntries(registry.entries.map((e) => [e.slug, e.added])) }, null, 2) + "\n")
  write(join(project, "generated/registry.json"), JSON.stringify(registry))
  write(join(project, "generated/loaders.ts"), loaders(registry, metaFiles))
  return registry
}

if (import.meta.main) {
  const { entries, problems } = await scanProject()
  console.log(`${entries.length} component${entries.length === 1 ? "" : "s"} ready`)
  for (const p of problems) console.error(`\ncomponents/${p.file}\n  ${p.message}`)
  if (process.argv.includes("--strict")) {
    const previews = JSON.parse(readFileSync(join(project, "data/previews.json"), "utf8"))
    const old = previewProblems(entries, previews, join(project, "components"), join(project, "public/previews"))
    if (old.length) console.error(`\n${old.join("\n")}\nRun: npm run record`)
    if (problems.length || old.length) process.exit(1)
  }
}
