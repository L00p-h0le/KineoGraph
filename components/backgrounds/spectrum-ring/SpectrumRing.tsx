"use client"

import { useEffect, useId, useRef, useState } from "react"
import { createRing, defaults, palettes, type RingSettings } from "./renderer"

export type { RingSettings }
export { palettes }

export type SpectrumRingProps = {
  className?: string
  settings?: Partial<RingSettings>
  controls?: boolean
  storageKey?: string
  paused?: boolean
  onSettingsChange?: (settings: RingSettings) => void
}

const switches = { dark: "Dark background", bloom: "Glow", lines: "Fine lines" }
const sliders = {
  rotation: ["Rotation speed", 0, 3, 0.05, "×"],
  drift: ["Color flow speed", 0, 3, 0.05, "×"],
  width: ["Ring thickness", 50, 150, 1, "%"],
} as const
const switchKeys = Object.keys(switches) as (keyof typeof switches)[]
const sliderKeys = Object.keys(sliders) as (keyof typeof sliders)[]
const names = Object.keys(palettes) as (keyof typeof palettes)[]

function normalize(input: Partial<RingSettings>, base = defaults) {
  const next = { ...base }
  for (const key of switchKeys) {
    if (typeof input[key] === "boolean") next[key] = input[key]
  }
  for (const key of sliderKeys) {
    const value = input[key]
    const [, min, max] = sliders[key]
    if (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max)
      next[key] = value
  }
  if (input.palette && names.includes(input.palette)) next.palette = input.palette
  return next
}

export function SpectrumRing({
  className = "h-full",
  settings = {},
  controls = false,
  storageKey,
  paused,
  onSettingsChange,
}: SpectrumRingProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof createRing> | null>(null)
  const [fallback, setFallback] = useState(false)
  const [preferences, setPreferences] = useState<Partial<RingSettings>>({})
  const [storageError, setStorageError] = useState(false)
  const [manualPause, setManualPause] = useState<boolean>()
  const [reduced, setReduced] = useState(false)
  const stopped = paused ?? manualPause ?? reduced
  const initial = normalize(settings)
  const current = normalize(preferences, initial)
  const panelId = useId()
  const gear = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)")
    function sync() {
      setReduced(media.matches)
    }
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    setPreferences({})
    setStorageError(false)
    if (!storageKey) return
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null")
      if (saved && typeof saved === "object") setPreferences(saved)
    } catch (error) {
      setStorageError(!(error instanceof SyntaxError))
    }
  }, [storageKey])

  useEffect(() => {
    const element = canvas.current!
    function mount() {
      try {
        engine.current = createRing(element)
        setFallback(false)
      } catch (error) {
        console.error(error)
        setFallback(true)
      }
    }
    function lost(event: Event) {
      event.preventDefault()
      engine.current?.dispose()
      engine.current = null
      setFallback(true)
    }
    mount()
    element.addEventListener("webglcontextlost", lost)
    element.addEventListener("webglcontextrestored", mount)
    return () => {
      element.removeEventListener("webglcontextlost", lost)
      element.removeEventListener("webglcontextrestored", mount)
      engine.current?.dispose()
      engine.current = null
    }
  }, [])

  const { dark, bloom, lines, rotation, drift, width, palette } = current
  useEffect(() => {
    engine.current?.update({ dark, bloom, lines, rotation, drift, width, palette }, stopped)
  }, [dark, bloom, lines, rotation, drift, width, palette, stopped, fallback])

  useEffect(() => {
    if (!controls) return
    const button = gear.current!
    const menu = panel.current!
    let timer: number
    function reveal(event?: PointerEvent) {
      clearTimeout(timer)
      button.classList.remove("opacity-0")
      if (event?.pointerType === "touch" || !matchMedia("(any-hover: hover)").matches) return
      timer = window.setTimeout(() => {
        if (!menu.matches(":popover-open")) button.classList.add("opacity-0")
      }, 2000)
    }
    function onToggle() {
      reveal()
    }
    document.addEventListener("pointermove", reveal)
    document.addEventListener("pointerdown", reveal)
    menu.addEventListener("toggle", onToggle)
    reveal()
    return () => {
      clearTimeout(timer)
      document.removeEventListener("pointermove", reveal)
      document.removeEventListener("pointerdown", reveal)
      menu.removeEventListener("toggle", onToggle)
    }
  }, [controls])

  function change(patch: Partial<RingSettings>) {
    const next = { ...current, ...patch }
    setPreferences(next)
    onSettingsChange?.(next)
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
        setStorageError(false)
      } catch {
        setStorageError(true)
      }
    }
  }

  return (
    <div
      className={"relative isolate overflow-hidden " + className}
      style={{ background: dark ? "#0b0b0c" : "white" }}
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="absolute inset-0 size-full"
        hidden={fallback}
      />
      {fallback && (
        <div
          aria-hidden="true"
          className="absolute -inset-[60%] -rotate-35 scale-y-[.26] rounded-full border-[8vmin]"
          style={{ borderColor: palettes[palette][0] }}
        />
      )}
      {controls && !fallback && (
        <>
          <button
            type="button"
            ref={gear}
            popoverTarget={panelId}
            aria-label="Settings"
            title="Settings"
            className="absolute right-[5%] bottom-[6%] grid size-11 cursor-pointer place-items-center rounded-full shadow-md transition-opacity duration-300 focus-visible:opacity-100 motion-reduce:transition-none"
            style={{ background: dark ? "#fafafa" : "#111", color: dark ? "#111" : "white" }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 2h4l.7 2.7 1.8 1 2.7-.7 2 3.5-2 2v3l2 2-2 3.5-2.7-.7-1.8 1L14 22h-4l-.7-2.7-1.8-1-2.7.7-2-3.5 2-2v-3l-2-2 2-3.5 2.7.7 1.8-1Z" />
              <circle cx="12" cy="12" r="3.4" />
            </svg>
          </button>
          <section
            ref={panel}
            popover="auto"
            id={panelId}
            aria-label="Ring settings"
            className="fixed inset-auto m-0 max-h-[calc(88dvh-65px)] w-[min(302px,90vw)] overflow-auto rounded-[20px] border border-white/20 bg-[#17171a] p-4 text-sm text-white shadow-2xl [color-scheme:dark] [&_button]:cursor-pointer [&_button]:font-mono [&_button]:text-xs [&_button]:tracking-wider [&_button]:uppercase"
            onToggle={(event) => {
              if (!event.currentTarget.matches(":popover-open")) return
              const rect = gear.current!.getBoundingClientRect()
              const menu = event.currentTarget
              menu.style.right =
                Math.max(8, Math.min(innerWidth - rect.right, innerWidth - menu.offsetWidth - 8)) +
                "px"
              menu.style.bottom =
                Math.max(
                  8,
                  Math.min(innerHeight - rect.top + 12, innerHeight - menu.offsetHeight - 8),
                ) + "px"
            }}
          >
            {paused === undefined && (
              <button
                type="button"
                className="mb-2 w-full rounded-full bg-white/15 p-3 hover:bg-white/25"
                onClick={() => setManualPause(!stopped)}
              >
                {stopped ? "Play ▷" : "Pause Ⅱ"}
              </button>
            )}
            {switchKeys.map((key) => (
              <label key={key} className="flex cursor-pointer items-center justify-between py-2">
                {switches[key]}
                <input
                  type="checkbox"
                  role="switch"
                  checked={current[key]}
                  onChange={(e) => change({ [key]: e.target.checked })}
                  className="h-5 w-9 cursor-pointer appearance-none rounded-full bg-zinc-600 p-0.5 before:block before:size-4 before:rounded-full before:bg-white checked:bg-violet-500 checked:before:translate-x-4"
                />
              </label>
            ))}
            <h2 className="my-3 border-t border-white/15 pt-4 font-mono text-xs tracking-widest text-zinc-300 uppercase">
              Motion &amp; shape
            </h2>
            {sliderKeys.map((key) => {
              const [label, min, max, step, unit] = sliders[key]
              const value = current[key] + unit
              return (
                <label key={key} className="mb-3 grid grid-cols-[1fr_auto] gap-1">
                  {label}
                  <span className="font-mono text-xs text-violet-200">{value}</span>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    aria-label={label}
                    aria-valuetext={value}
                    className="col-span-2 w-full cursor-pointer accent-violet-400"
                    value={current[key]}
                    onChange={(e) => change({ [key]: e.target.valueAsNumber })}
                  />
                </label>
              )
            })}
            <h2 className="my-3 border-t border-white/15 pt-4 font-mono text-xs tracking-widest text-zinc-300 uppercase">
              Palette
            </h2>
            {names.map((name) => (
              <button
                type="button"
                key={name}
                onClick={() => change({ palette: name })}
                aria-pressed={palette === name}
                className="flex w-full items-center gap-3 rounded-lg p-2.5 hover:bg-white/10 aria-pressed:bg-white/15"
              >
                <span className="flex overflow-hidden rounded">
                  {palettes[name].map((hex, i) => (
                    <i key={i} className="h-4 w-4" style={{ background: hex }} />
                  ))}
                </span>
                {name}
                {name === palette && (
                  <span className="ml-auto" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            ))}
            <button
              type="button"
              className="mt-3 w-full rounded-full border border-white/25 p-3 hover:bg-white/10"
              onClick={() => change(initial)}
            >
              Reset to defaults
            </button>
            {storageError && (
              <p role="status" className="mt-2 text-amber-200">
                Browser storage unavailable. Settings last until reload.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
