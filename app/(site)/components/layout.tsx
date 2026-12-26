import { briefs } from "@/lib/registry"
import { Sidebar } from "@/ui/sidebar"

export default function ComponentsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:flex">
      <Sidebar entries={briefs} />
      <main id="content" className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-8 lg:py-12">{children}</main>
    </div>
  )
}
