"use client"

import Link from "next/link"
import { useRef, useState, ViewTransition } from "react"
import { isNew, type Brief } from "@/lib/catalogue"
import { categories } from "@/lib/types"
import { useNow } from "@/lib/now"

export function Card({ entry }: { entry: Brief }) {
  const clip = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const now = useNow()

  const play = () => {
    if (!clip.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // Fails when the pointer has already left. The still is showing, so there is nothing to do.
    clip.current.play().then(() => setPlaying(true), () => {})
  }
  const stop = () => {
    clip.current?.pause()
    setPlaying(false)
  }

  return (
    <article>
      <Link
        href={`/components/${entry.slug}`}
        className="group block rounded-lg"
        onPointerEnter={(e) => e.pointerType === "mouse" && play()}
        onPointerLeave={stop}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && play()}
        onBlur={stop}
      >
        <ViewTransition name={`stage-${entry.slug}`} share="stage" default="none">
          <div className="relative aspect-[8/5] overflow-hidden rounded-lg after:pointer-events-none after:absolute after:inset-0 after:rounded-lg after:border" style={{ background: entry.background }}>
            {entry.media && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed when recorded */}
                <img src={`/previews/${entry.slug}/landscape.webp?v=${entry.media}`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                <video ref={clip} src={`/previews/${entry.slug}/landscape.mp4?v=${entry.media}`} muted loop playsInline preload="none" className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${playing ? "" : "opacity-0"}`} />
              </>
            )}
          </div>
        </ViewTransition>
        <div className="mt-3 flex items-baseline gap-2">
          <h3 className="decoration-line underline-offset-4 group-hover:underline">{entry.name}</h3>
          {now !== null && isNew(entry.added, now) && <span className="text-xs text-quiet">New</span>}
          <span className="ml-auto text-quiet">{categories[entry.category]}</span>
        </div>
      </Link>
    </article>
  )
}
