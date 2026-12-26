import type { Metadata } from "next"
import { briefs, problems } from "@/lib/registry"
import { site } from "@/site.config"
import { Catalogue } from "@/ui/catalogue"

export const metadata: Metadata = { title: "All components", description: site.description }

export default function ComponentsPage() {
  // The build stops when there are problems, so these only ever show while developing.
  return <Catalogue entries={briefs} problems={problems} />
}
