import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { Entry } from "../lib/types.ts"

export type Previews = Record<string, { hash: string; ok: boolean; error?: string }>

export const shapes = { landscape: [960, 600], portrait: [600, 740] } as const
const files = Object.keys(shapes).flatMap((shape) => [`${shape}.webp`, `${shape}.mp4`])

/** The clip the owner made: preview.mp4 in the component's folder, or Name.preview.mp4 beside a loose file. */
export function ownClip(entry: Entry, components: string) {
  const inFolder = entry.importPath.split("/").length > 2
  const [category, folder] = entry.importPath.split("/")
  const file = inFolder ? join(components, category, folder, "preview.mp4") : join(components, `${entry.importPath}.preview.mp4`)
  return existsSync(file) ? file : undefined
}

export function previewHash(entry: Entry, components: string) {
  const own = ownClip(entry, components)
  return own ? createHash("sha256").update(entry.hash).update(readFileSync(own)).digest("hex").slice(0, 16) : entry.hash
}

/** Undefined when the preview is up to date. */
export function previewProblem(entry: Entry, previews: Previews, components: string, clips: string): string | undefined {
  const preview = previews[entry.slug]
  if (preview?.hash === previewHash(entry, components)) {
    if (!preview.ok) return `${entry.name} stopped working while its preview was recorded: ${preview.error}`
    if (files.every((file) => existsSync(join(clips, entry.slug, file)))) return
  } else if (preview) return `${entry.name} has changed since its preview was recorded.`
  return `${entry.name} has no preview yet.`
}

export const previewProblems = (entries: Entry[], previews: Previews, components: string, clips: string) =>
  entries.flatMap((entry) => previewProblem(entry, previews, components, clips) ?? [])
