"use client"

import { Component as ReactComponent, useEffect, useState, type ComponentType, type ReactNode } from "react"
import { loaders } from "@/generated/loaders"
import { frameKey, type FromFrame, type ToFrame } from "@/lib/preview"

const send = (message: FromFrame) => window.parent.postMessage(message, window.location.origin)
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

let pause: (paused: boolean) => void = () => {}
let report: (error: unknown) => void = () => {}

// This runs before the component's own code loads, so its animation loop always goes through here.
if (typeof window !== "undefined") {
  const request = window.requestAnimationFrame.bind(window)
  const cancel = window.cancelAnimationFrame.bind(window)
  const running = new Map<number, number>()
  const held = new Map<number, FrameRequestCallback>()
  let paused = false
  let last = 0
  let stopped: Animation[] = []

  const run = (id: number, callback: FrameRequestCallback) => {
    running.set(id, request((time) => {
      running.delete(id)
      if (paused) held.set(id, callback)
      else callback(time)
    }))
  }
  window.requestAnimationFrame = (callback) => {
    const id = ++last
    if (paused) held.set(id, callback)
    else run(id, callback)
    return id
  }
  window.cancelAnimationFrame = (id) => {
    held.delete(id)
    cancel(running.get(id) ?? 0)
    running.delete(id)
  }
  pause = (next) => {
    if (next === paused) return
    paused = next
    if (paused) {
      stopped = document.getAnimations().filter((a) => a.playState === "running")
      stopped.forEach((a) => a.pause())
      return
    }
    stopped.forEach((a) => a.play())
    const waiting = [...held]
    held.clear()
    waiting.forEach(([id, callback]) => run(id, callback))
  }
}

class Boundary extends ReactComponent<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch(error: unknown) {
    report(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady])
  return null
}

const ready = () => send({ type: "ready" })

export function Stage({ slug }: { slug: string }) {
  const [loaded, setLoaded] = useState<{ Shown: ComponentType<Record<string, unknown>>; initial: Record<string, unknown> }>()
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [run, setRun] = useState(0)

  useEffect(() => {
    let failed = false
    let shown = false
    const fail = (error: unknown) => {
      failed = true
      send({ type: "error", message: messageOf(error) })
    }
    report = fail
    const onMessage = (event: MessageEvent<ToFrame>) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return
      const message = event.data
      if (message.type === "pause") pause(message.paused)
      if (message.type === "props") setValues(message.values)
      if (message.type === "replay" || (message.type === "props" && failed)) {
        failed = false
        setRun((n) => n + 1)
      } else if (message.type === "props" && shown) ready()
    }
    const onError = (event: ErrorEvent) => {
      if (!event.message.startsWith("ResizeObserver loop")) fail(event.error ?? event.message)
    }
    const onRejection = (event: PromiseRejectionEvent) => {
      // A play() or fetch that was interrupted or not allowed. The component is still fine.
      if (!["AbortError", "NotAllowedError"].includes(event.reason?.name)) fail(event.reason)
    }
    const onKey = (event: KeyboardEvent) => {
      const key = frameKey(event)
      if (key) send({ type: "key", key })
    }
    window.addEventListener("message", onMessage)
    window.addEventListener("error", onError)
    window.addEventListener("unhandledrejection", onRejection)
    window.addEventListener("keydown", onKey)
    loaders[slug]().then(([Shown, meta]) => {
      shown = true
      setLoaded({ Shown, initial: meta.props ?? {} })
    }, fail)
    return () => {
      window.removeEventListener("message", onMessage)
      window.removeEventListener("error", onError)
      window.removeEventListener("unhandledrejection", onRejection)
      window.removeEventListener("keydown", onKey)
    }
  }, [slug])

  if (!loaded) return null
  const { Shown, initial } = loaded
  return (
    <Boundary key={run}>
      <Shown {...initial} {...values} />
      <Ready onReady={ready} />
    </Boundary>
  )
}
