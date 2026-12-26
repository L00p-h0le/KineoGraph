"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { createBook, type Book, type Theme } from "@/lib/book/engine"
import { fillBook } from "@/lib/book/fill"
import type { Brief } from "@/lib/catalogue"
import { categories } from "@/lib/types"
import { site } from "@/site.config"
import { Card } from "./card"
import { PreviewFrame } from "./preview-frame"

const invitation = "Open a page, try it, copy the code."
const themeNow = () => document.documentElement.dataset.theme as Theme

export function Hero({ entries }: { entries: Brief[] }) {
  const sheets = useMemo(() => fillBook(entries), [entries])
  const shown = useMemo(() => [...new Set(sheets.filter((e) => e !== null))], [sheets])
  const canvas = useRef<HTMLCanvasElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const book = useRef<Book>(null)
  const [works, setWorks] = useState(true)
  const [under, setUnder] = useState<{ entry: Brief; on: boolean } | null>(null)
  const [open, setOpen] = useState<Brief | null>(null)
  const [flat, setFlat] = useState(false)
  /** Starting a component can hold the page up, so it waits until the page has unfolded. Its recording shows until then. */
  const [live, setLive] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const fail = () => setWorks(false)
    const closed = () => {
      dialog.current?.close()
      setOpen(null)
      setFlat(false)
      setLive(false)
    }
    const made = createBook(canvas.current!, sheets, themeNow(), {
      // The last name stays while it fades out.
      onHover: (entry) => setUnder((last) => (entry ? { entry, on: true } : last && { ...last, on: false })),
      onOpen: (entry) => {
        setOpen(entry)
        setReady(false)
        dialog.current!.showModal()
        closeButton.current!.focus()
      },
      onFlat: () => {
        setFlat(true)
        setLive(true)
      },
      onClosed: closed,
      onLost: fail,
    })
    if (!made) return fail()
    book.current = made
    const themes = new MutationObserver(() => made.setTheme(themeNow()))
    themes.observe(document.documentElement, { attributeFilter: ["data-theme"] })
    return () => {
      themes.disconnect()
      made.destroy()
      closed()
    }
  }, [sheets])

  // Once the live component has faded in over the page, the book behind it can stop.
  useEffect(() => {
    if (!flat || !ready) return
    const timer = setTimeout(() => book.current?.rest(), 700)
    return () => clearTimeout(timer)
  }, [flat, ready])

  const close = () => {
    setFlat(false)
    book.current?.close()
  }
  const step = (by: number) => {
    if (!open || shown.length < 2) return
    const next = shown[(shown.indexOf(open) + by + shown.length) % shown.length]
    setOpen(next)
    setReady(false)
    book.current?.show(next)
  }

  if (!works) {
    return (
      <main id="content" className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
        <h1 className="max-w-xs text-[19px] leading-snug tracking-tight text-balance">{site.headline}</h1>
        <p className="mt-1.5 text-quiet">{invitation}</p>
        <div className="mt-12 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {shown.slice(0, 12).map((entry) => <Card key={entry.slug} entry={entry} />)}
        </div>
      </main>
    )
  }

  const action = "shrink-0 rounded-sm hover:text-(--strong)"
  return (
    <main id="content" data-open={open ? "" : undefined} className="book relative -mt-14 h-dvh overflow-hidden">
      <canvas ref={canvas} role="img" aria-label="A book of components standing open" tabIndex={-1} className="absolute inset-0 size-full cursor-grab touch-pan-y outline-none" />

      <div className="book-text pointer-events-none absolute bottom-5 left-4 max-w-64 sm:bottom-8 sm:left-6">
        <h1 className="text-[19px] leading-[1.28] tracking-[-0.012em] text-balance">{site.headline}</h1>
        <p className="mt-1.5 text-quiet">{invitation}</p>
      </div>
      <p data-testid="under-pointer" data-on={under?.on ? "" : undefined} aria-hidden="true" className="pointer-events-none absolute bottom-30 left-1/2 -translate-x-1/2 whitespace-nowrap text-quiet opacity-0 transition-opacity duration-350 data-on:opacity-100 md:bottom-8">
        {under && <><b className="mr-2.5 font-normal text-ink">{under.entry.name}</b>{categories[under.entry.category]}</>}
      </p>

      {/* The same components for keyboards and screen readers. It shows itself when it is reached. */}
      <nav aria-label="Components in the book" className="pointer-events-none absolute right-4 bottom-5 max-h-[60dvh] overflow-auto rounded-md bg-paper p-3 text-right opacity-0 focus-within:pointer-events-auto focus-within:opacity-100 sm:right-6 sm:bottom-8">
        <ul className="space-y-1">
          {shown.map((entry) => <li key={entry.slug}><Link href={`/components/${entry.slug}`}>{entry.name}</Link></li>)}
        </ul>
      </nav>

      {/* Lies exactly over the unfolded page. The sizes match lib/book/engine.ts. */}
      <dialog
        ref={dialog}
        aria-label={open ? `${open.name}, preview` : "Preview"}
        data-flat={flat ? "" : undefined}
        className="book-page fixed top-[5dvh] left-[5%] m-0 h-[90dvh] max-h-none w-[90%] max-w-none flex-col bg-transparent p-0 text-(--soft) opacity-0 transition-opacity duration-400 backdrop:bg-transparent open:flex data-flat:opacity-100 not-data-flat:pointer-events-none"
        onCancel={(e) => { e.preventDefault(); close() }}
        onClose={close}
        onClick={(e) => e.target === e.currentTarget && close()}
        onKeyDown={(e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return
          if (e.key === "ArrowLeft") step(-1)
          if (e.key === "ArrowRight") step(1)
        }}
      >
        <div className="mx-2 mt-2 min-h-0 flex-1">
          {open && live && <PreviewFrame key={open.slug} slug={open.slug} name={open.name} paused={!flat} onReady={() => setReady(true)} onKey={(key) => key === "Escape" && close()} className="h-full" />}
        </div>
        <footer className="flex h-[92px] shrink-0 flex-wrap content-center items-center gap-x-5.5 gap-y-2 px-3.5 sm:h-[58px] sm:flex-nowrap sm:px-5.5">
          <p className="mr-auto w-full min-w-0 truncate sm:w-auto">
            <b className="mr-2.5 font-medium text-(--strong)">{open?.name}</b>{open && categories[open.category]}
          </p>
          {shown.length > 1 && (
            <>
              <button type="button" onClick={() => step(-1)} className={action}>Previous</button>
              <button type="button" onClick={() => step(1)} className={action}>Next</button>
            </>
          )}
          <Link href={open ? `/components/${open.slug}` : "/components"} className={action}>Get the code</Link>
          <button ref={closeButton} type="button" onClick={close} className={`${action} ml-auto sm:ml-0`}>Close</button>
        </footer>
      </dialog>
    </main>
  )
}
