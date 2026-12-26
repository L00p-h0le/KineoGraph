"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useRef, useState } from "react"
import { filterEntries, inOrder, isNew, type Brief } from "@/lib/catalogue"
import { useNow } from "@/lib/now"
import { categories, type Category } from "@/lib/types"
import { Icon } from "./icons"

function List({ entries, onChoose }: { entries: Brief[]; onChoose?: () => void }) {
  const path = usePathname()
  const now = useNow()
  const [q, setQ] = useState("")
  const [category, setCategory] = useState<Category | null>(null)
  const filled = (Object.keys(categories) as Category[]).filter((c) => entries.some((e) => e.category === c))
  const found = inOrder(filterEntries(entries, { q, category }))

  return (
    <>
      <Link href="/components" onClick={onChoose} aria-current={path === "/components" ? "page" : undefined} className="block py-1.5 text-quiet hover:text-ink aria-[current]:text-ink">
        Browse all components
      </Link>
      {filled.length > 1 && (
        <div className="mt-3 -ml-2 flex">
          {([null, ...filled] as const).map((c) => {
            const name = c ? categories[c] : "Everything"
            return (
              <button key={name} type="button" title={name} aria-label={`List ${name.toLowerCase()}`} aria-pressed={category === c} onClick={() => setCategory(c)} className="grid size-8 place-items-center rounded-md text-quiet hover:text-ink aria-pressed:text-ink">
                <Icon name={c ?? "all"} />
              </button>
            )
          })}
        </div>
      )}
      <label className="mt-2 flex items-center gap-2 border-b text-quiet focus-within:border-quiet">
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" aria-label="Filter the list" className="h-9 w-full bg-transparent text-ink outline-none placeholder:text-quiet" />
      </label>
      {filled.map((c) => {
        const inside = found.filter((e) => e.category === c)
        return inside.length > 0 && (
          <section key={c} className="mt-6">
            <h2 className="text-xs text-quiet">{categories[c]}</h2>
            <ul className="mt-1.5">
              {inside.map((e) => {
                const current = path === `/components/${e.slug}`
                return (
                  <li key={e.slug}>
                    <Link href={`/components/${e.slug}`} onClick={onChoose} aria-current={current ? "page" : undefined} className="-ml-3 flex items-baseline gap-2 border-l border-transparent py-1 pl-3 text-quiet hover:text-ink aria-[current]:border-ink aria-[current]:text-ink">
                      {e.name}
                      {now !== null && isNew(e.added, now) && <span className="text-xs text-quiet"><span className="sr-only">, </span>New</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      {found.length === 0 && <p className="mt-6 text-quiet">Nothing matches.</p>}
    </>
  )
}

export function Sidebar({ entries }: { entries: Brief[] }) {
  const drawer = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const close = () => drawer.current?.close()

  return (
    <>
      <nav aria-label="Components" className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-60 shrink-0 overflow-y-auto border-r px-6 py-7 lg:block">
        <List entries={entries} />
      </nav>
      <div className="border-b px-4 sm:px-6 lg:hidden">
        <button type="button" className="flex h-11 items-center gap-2 text-quiet hover:text-ink" onClick={() => { setOpen(true); drawer.current?.showModal() }}>
          <Icon name="menu" /> All components
        </button>
      </div>
      <dialog
        ref={drawer}
        aria-label="Components"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] overflow-y-auto border-r bg-paper text-ink backdrop:bg-black/50"
      >
        {open && (
          <div className="px-6 py-4">
            <button type="button" aria-label="Close" onClick={close} className="float-right -mr-2 grid size-9 place-items-center text-quiet hover:text-ink"><Icon name="close" /></button>
            <List entries={entries} onChoose={close} />
          </div>
        )}
      </dialog>
    </>
  )
}
