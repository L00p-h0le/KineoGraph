import Link from "next/link"
import { entries } from "@/lib/registry"
import { categories, type Category } from "@/lib/types"
import { site } from "@/site.config"
import { ThemeSwitch } from "./theme-switch"

export function Header() {
  const filled = (Object.keys(categories) as Category[]).filter((c) => entries.some((e) => e.category === c))
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-6 border-b bg-paper px-4 sm:px-6">
      <Link href="/" className="font-medium tracking-tight">{site.name}</Link>
      <nav aria-label="Main" className="ml-auto flex items-center gap-6 text-quiet">
        {filled.map((c) => (
          <Link key={c} href={`/components?category=${c}`} className="hidden hover:text-ink md:block">{categories[c]}</Link>
        ))}
        <Link href="/components" className="hover:text-ink">Browse all</Link>
      </nav>
      <div className="-mr-2 -ml-3"><ThemeSwitch /></div>
    </header>
  )
}
