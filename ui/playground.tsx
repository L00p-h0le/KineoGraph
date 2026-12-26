"use client"

import { useRouter } from "next/navigation"
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, ViewTransition } from "react"
import { getPath, setPath } from "@/lib/controls"
import { frameKey, type FrameKey } from "@/lib/preview"
import { useFavourites } from "@/lib/store"
import type { Entry } from "@/lib/types"
import { changedProps, promptText, usageCode } from "@/lib/usage"
import { Block, CodeTab } from "./code-tab"
import { Controls } from "./controls"
import { CopyButton } from "./copy-button"
import { Icon } from "./icons"
import { PreviewFrame } from "./preview-frame"
import { Usage } from "./usage"

const widths = { Desktop: null, Tablet: 768, Phone: 390 } as const
const narrowest = 280
const step = 16

export function Playground({ entry, still, html, previous, next }: { entry: Entry; still?: string; html: Record<string, string>; previous?: string; next?: string }) {
  const router = useRouter()
  const id = useId()
  const [tab, setTab] = useState<"Preview" | "Code">("Preview")
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [run, setRun] = useState(0)
  /** Null fills the space there is. */
  const [width, setWidth] = useState<number | null>(null)
  const [room, setRoom] = useState(0)
  const [dragging, setDragging] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const [favourites, toggleFavourite] = useFavourites()
  const favourite = favourites.has(entry.slug)
  const changed = changedProps(entry, values)
  const shownWidth = Math.min(width ?? room, room)

  const goTo = (key: FrameKey) => {
    const slug = key === "[" ? previous : key === "]" ? next : undefined
    if (slug) router.push(`/components/${slug}`)
  }
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const key = frameKey(event)
    if (key) goTo(key)
  })
  // A layout effect, so this page stops listening the moment the next one is shown.
  useLayoutEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener("keydown", listener)
    return () => window.removeEventListener("keydown", listener)
  }, [])
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setRoom(Math.round(e.contentRect.width)))
    observer.observe(area.current!)
    return () => observer.disconnect()
  }, [])

  const reset = () => {
    setValues({})
    setRun((n) => n + 1)
  }
  const resize = (to: number) => setWidth(to >= room ? null : Math.max(narrowest, Math.round(to)))
  const action = "grid size-8 place-items-center rounded-md text-quiet hover:text-ink aria-pressed:text-ink"

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-x-1 gap-y-2">
        <div role="tablist" aria-label="View" className="mr-auto flex gap-5" onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
          const other = tab === "Preview" ? "Code" : "Preview"
          setTab(other)
          document.getElementById(`${id}-${other}`)?.focus()
        }}>
          {(["Preview", "Code"] as const).map((name) => (
            <button key={name} id={`${id}-${name}`} type="button" role="tab" aria-selected={tab === name} aria-controls={`${id}-${name}-panel`} tabIndex={tab === name ? 0 : -1} onClick={() => setTab(name)} className="h-8 border-b border-transparent text-quiet hover:text-ink aria-selected:border-ink aria-selected:text-ink">
              {name}
            </button>
          ))}
        </div>
        {tab === "Preview" && (
          <>
            <fieldset className="mr-2 hidden md:flex">
              <legend className="sr-only">Preview width</legend>
              {(["Desktop", "Tablet", "Phone"] as const).map((name) => (
                <label key={name} title={name} className={`${action} relative cursor-pointer has-checked:text-ink has-focus-visible:outline-2`}>
                  <input type="radio" name={`${id}-width`} aria-label={name} checked={width === widths[name]} onChange={() => setWidth(widths[name])} className="absolute inset-0 size-full cursor-pointer opacity-0" />
                  <Icon name={name.toLowerCase() as "desktop" | "tablet" | "phone"} />
                </label>
              ))}
            </fieldset>
            <button type="button" title="Replay" aria-label="Replay" onClick={() => setRun((n) => n + 1)} className={action}><Icon name="replay" /></button>
          </>
        )}
        <button type="button" title="Favourite" aria-label="Favourite" aria-pressed={favourite} onClick={() => toggleFavourite(entry.slug)} className={action}><Icon name="heart" filled={favourite} /></button>
        <CopyButton text={() => window.location.href.split(/[?#]/)[0]} label="Share: copy the link" done="Link copied">Share</CopyButton>
        <CopyButton text={() => promptText(entry, values)} className="-mr-2.5">Copy for AI</CopyButton>
      </div>

      <div id={`${id}-Preview-panel`} role="tabpanel" aria-labelledby={`${id}-Preview`} hidden={tab !== "Preview"} className="mt-4">
        <div ref={area} className="relative">
          <ViewTransition name={`stage-${entry.slug}`} share="stage" default="none">
            <div className="relative mx-auto h-[min(34rem,68vh)]" style={{ width: width === null ? "100%" : shownWidth }}>
              <PreviewFrame slug={entry.slug} name={entry.name} values={changed} run={run} background={entry.background} still={still} onKey={goTo} onReset={reset} className={`h-full rounded-lg after:pointer-events-none after:absolute after:inset-0 after:rounded-lg after:border ${dragging ? "pointer-events-none" : ""}`} />
              <div
                role="slider"
                tabIndex={0}
                aria-label="Preview width"
                aria-valuemin={narrowest}
                aria-valuemax={room}
                aria-valuenow={shownWidth}
                aria-valuetext={`${shownWidth} pixels`}
                className="group absolute inset-y-0 -right-4 hidden w-4 cursor-ew-resize touch-none place-items-center md:grid"
                onKeyDown={(e) => {
                  const to = { ArrowLeft: shownWidth - step, ArrowDown: shownWidth - step, ArrowRight: shownWidth + step, ArrowUp: shownWidth + step, Home: narrowest, End: room }[e.key]
                  if (to === undefined) return
                  e.preventDefault()
                  resize(to)
                }}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true) }}
                onPointerMove={(e) => {
                  if (!dragging) return
                  // The preview stays centred, so it grows on both sides.
                  const box = area.current!.getBoundingClientRect()
                  resize((e.clientX - 8 - (box.left + box.width / 2)) * 2)
                }}
                onLostPointerCapture={() => setDragging(false)}
              >
                <span className="h-10 w-[3px] rounded-full bg-quiet opacity-50 group-hover:opacity-100 group-focus-visible:opacity-100" />
              </div>
              {(dragging || width !== null) && <span className="absolute top-full right-0 mt-1.5 text-xs text-quiet tabular-nums">{shownWidth}px</span>}
            </div>
          </ViewTransition>
        </div>

        {entry.controls.length > 0 && (
          <section className="mt-10">
            <div className="flex h-8 items-center justify-between">
              <h2 className="text-lg font-medium tracking-tight">Customize</h2>
              <button type="button" onClick={reset} disabled={!entry.controls.some((c) => (getPath(values, c.path) ?? c.default) !== c.default)} className="h-8 text-quiet hover:text-ink disabled:invisible">Reset</button>
            </div>
            <div className="mt-2 border-t">
              <Controls controls={entry.controls} values={values} onChange={(path, value) => setValues((v) => setPath(v, path, value))} />
            </div>
          </section>
        )}

        <section className="mt-16">
          <h2 className="mb-3 text-lg font-medium tracking-tight">Usage</h2>
          <Block title="Example.tsx" copy={() => usageCode(entry, values)} label="Copy example"><Usage code={usageCode(entry, values).trimEnd()} /></Block>
        </section>
      </div>

      <div id={`${id}-Code-panel`} role="tabpanel" aria-labelledby={`${id}-Code`} hidden={tab !== "Code"} className="mt-6">
        <CodeTab entry={entry} html={html} />
      </div>
    </>
  )
}
