"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import type { FrameKey, FromFrame, ToFrame } from "@/lib/preview"

type Props = {
  slug: string
  name: string
  /** Only the props that differ from how the component is first shown. */
  values?: Record<string, unknown>
  /** Change this to start the component again. */
  run?: number
  paused?: boolean
  background?: string
  /** Shown until the component is ready. */
  still?: string
  onKey?: (key: FrameKey) => void
  onReset?: () => void
  onReady?: () => void
  className?: string
}

/** Runs one component on a page of its own, so its styles and crashes stay there. */
export function PreviewFrame({ slug, name, values = {}, run = 0, paused = false, background, still, onKey, onReset, onReady, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [state, setState] = useState<"loading" | "ready" | { error: string }>("loading")
  const [visible, setVisible] = useState(true)
  const text = JSON.stringify(values)
  const stopped = paused || !visible

  const post = (message: ToFrame) => frame.current?.contentWindow?.postMessage(message, window.location.origin)

  const receive = useEffectEvent((event: MessageEvent<FromFrame>) => {
    if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return
    const message = event.data
    if (message.type === "error") setState({ error: message.message })
    if (message.type === "key") onKey?.(message.key)
    if (message.type === "ready") {
      if (state === "loading") {
        // The first settings may have been sent before the frame was listening.
        post({ type: "props", values })
        post({ type: "pause", paused: stopped })
        onReady?.()
      }
      setState("ready")
    }
  })

  useEffect(() => {
    const listener = (event: MessageEvent) => receive(event)
    window.addEventListener("message", listener)
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(box.current!)
    return () => {
      window.removeEventListener("message", listener)
      observer.disconnect()
    }
  }, [])

  useEffect(() => post({ type: "props", values: JSON.parse(text) }), [text])
  useEffect(() => post({ type: "pause", paused: stopped }), [stopped])
  useEffect(() => {
    if (run) post({ type: "replay" })
  }, [run])

  return (
    <div ref={box} className={`relative overflow-hidden ${className}`} style={{ background: still ? `${background} url("${still}") center / cover` : background }}>
      <iframe
        ref={frame}
        src={`/preview/${slug}`}
        title={`${name}, live preview`}
        className={`block size-full transition-opacity duration-500 ${state === "loading" ? "opacity-0" : ""}`}
      />
      {typeof state === "object" && (
        <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-2 bg-[#0d0d0e] p-6 text-center text-[#dededf]">
          <p>This component stopped working</p>
          <p className="max-w-md font-mono text-xs break-words text-[#9a9aa0]">{state.error}</p>
          {onReset && (
            <button type="button" onClick={onReset} className="mt-3 h-8 rounded-md border border-white/20 px-3 text-sm hover:bg-white/10">
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  )
}
