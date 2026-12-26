// Holds every component's code. Import it only from pages, never from anything that runs in the browser.
import "server-only"
import previews from "@/data/previews.json"
import registry from "@/generated/registry.json"
import type { Brief } from "./catalogue.ts"
import type { Registry } from "./types.ts"

export const { entries, problems } = registry as unknown as Registry

const recorded = previews as Record<string, { hash: string; ok: boolean }>
export const briefs: Brief[] = entries.map(({ slug, name, description, category, added, background }) => ({
  slug, name, description, category, added, background,
  media: recorded[slug]?.ok ? recorded[slug].hash : undefined,
}))
