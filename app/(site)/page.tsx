import { briefs } from "@/lib/registry"
import { Hero } from "@/ui/hero"

export default function Home() {
  return <Hero entries={briefs} />
}
