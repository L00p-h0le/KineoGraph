"use client"

import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react"
import { filterEntries, isCategory, newSince, type Brief } from "@/lib/catalogue"
import { useFavourites, useLastVisit } from "@/lib/store"
import { categories, type Category, type Problem } from "@/lib/types"
import { Card } from "./card"
import { Icon } from "./icons"

/** Kept apart from the list. Next.js only knows the link in the browser, and would swap the whole list, and anything typed in it, to read it. */
function ReadLink({ onChange }: { onChange: (params: URLSearchParams) => void }) {
  const params = useSearchParams()
  useLayoutEffect(() => onChange(params), [params, onChange])
  return null
}

const unfiltered = new URLSearchParams()

export function Catalogue({ entries, problems }: { entries: Brief[]; problems: Problem[] }) {
  const [params, setParams] = useState<URLSearchParams>(unfiltered)
  const [favourites] = useFavourites()
  const fresh = newSince(entries, useLastVisit())
  const wanted = params.get("category")
  const category = isCategory(wanted) && entries.some((e) => e.category === wanted) ? wanted : null
  const sort = params.get("sort") === "name" ? "name" : "newest"
  const onlyFavourites = params.get("favourites") === "1"
  const linked = params.get("q") ?? ""
  const [q, setQ] = useState("")
  const search = useRef<HTMLInputElement>(null)

  // Follow the link when it changes for another reason than typing here.
  useLayoutEffect(() => {
    if (document.activeElement !== search.current) setQ(linked)
  }, [linked])
  // Pick up what was typed before this code had loaded.
  useEffect(() => {
    const early = search.current!.value
    if (!early || document.activeElement !== search.current) return
    setQ(early)
    change({ q: early.trim() })
  }, [])

  const change = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    window.history.replaceState(null, "", next.size ? `?${next}` : window.location.pathname)
  }

  const shown = filterEntries(entries, { q, category, sort, favourites: onlyFavourites ? favourites : undefined })
  const filtering = q.trim() !== "" || category !== null || onlyFavourites
  const filled = (Object.keys(categories) as Category[]).filter((c) => entries.some((e) => e.category === c))
  const field = "h-9 rounded-md border bg-transparent px-2.5 text-ink hover:border-quiet"

  return (
    <>
      <Suspense><ReadLink onChange={setParams} /></Suspense>
      <h1 className="text-3xl font-medium tracking-tight">{category ? categories[category] : "All components"}</h1>
      <p className="mt-2 text-quiet">
        {entries.length} {entries.length === 1 ? "component" : "components"}
        {fresh.length > 0 && `, ${fresh.length} new since your last visit`}
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-2" role="search">
        <label className={`${field} flex min-w-56 flex-1 items-center gap-2 focus-within:border-quiet`}>
          <span className="text-quiet"><Icon name="search" /></span>
          <input
            ref={search}
            type="search"
            aria-label="Search components"
            placeholder="Search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              change({ q: e.target.value.trim() })
            }}
            className="w-full bg-transparent outline-none placeholder:text-quiet"
          />
        </label>
        {filled.length > 1 && (
          <select aria-label="Category" value={category ?? ""} onChange={(e) => change({ category: e.target.value })} className={field}>
            <option value="">All components</option>
            {filled.map((c) => <option key={c} value={c}>{categories[c]}</option>)}
          </select>
        )}
        <select aria-label="Sort" value={sort} onChange={(e) => change({ sort: e.target.value === "name" ? "name" : null })} className={field}>
          <option value="newest">Newest</option>
          <option value="name">A–Z</option>
        </select>
        <button type="button" aria-pressed={onlyFavourites} onClick={() => change({ favourites: onlyFavourites ? null : "1" })} className={`${field} flex items-center gap-2 text-quiet aria-pressed:border-quiet aria-pressed:text-ink`}>
          <Icon name="heart" filled={onlyFavourites} /> Favourites
        </button>
      </div>

      {shown.length > 0 || (!filtering && problems.length > 0) ? (
        <div className="mt-8 grid gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
          {!filtering && problems.map((p) => (
            <article key={p.file + p.message}>
              <div className="flex aspect-[8/5] flex-col justify-end overflow-auto rounded-lg border border-dashed border-quiet p-4">
                <p className="font-mono text-xs break-all text-quiet">components/{p.file}</p>
                <p className="mt-2">{p.message}</p>
              </div>
              <h3 className="mt-3">{p.name} <span className="text-quiet">is not showing yet</span></h3>
            </article>
          ))}
          {shown.map((e) => <Card key={e.slug} entry={e} />)}
        </div>
      ) : (
        <div className="mt-8 border-t py-16">
          <p>{onlyFavourites && favourites.size === 0 ? "You have no favourites yet. Use the heart on a component's page to add one." : filtering ? "Nothing matches these filters." : "There are no components yet."}</p>
          {filtering && (
            <button type="button" className="mt-4 h-9 rounded-md border px-3 hover:border-quiet" onClick={() => { setQ(""); change({ q: null, category: null, favourites: null }) }}>
              Clear filters
            </button>
          )}
        </div>
      )}
    </>
  )
}
