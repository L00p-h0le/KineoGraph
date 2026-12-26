import type { MetadataRoute } from "next"
import { entries } from "@/lib/registry"
import { site } from "@/site.config"

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/components", ...entries.map((e) => `/components/${e.slug}`), "/license"].map((path) => ({ url: new URL(path, site.url).href }))
}
