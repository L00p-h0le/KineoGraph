"use client"

import { useId } from "react"
import { getPath } from "@/lib/controls"
import type { Control } from "@/lib/types"

type Values = Record<string, unknown>

function Field({ control, value, onChange }: { control: Control; value: unknown; onChange: (value: unknown) => void }) {
  const id = useId()
  const row = "flex min-h-11 items-center gap-4 border-b py-1.5"
  if (control.kind === "boolean")
    return (
      <div className={row}>
        <span id={id} className="flex-1">{control.label}</span>
        <button type="button" role="switch" aria-labelledby={id} aria-checked={value === true} onClick={() => onChange(value !== true)} className="group flex h-6 w-10 items-center rounded-md border border-quiet p-[3px] aria-checked:bg-ink">
          <span className="block h-4 w-3.5 rounded-[3px] bg-quiet transition-transform duration-200 group-aria-checked:translate-x-[18px] group-aria-checked:bg-paper" />
        </button>
      </div>
    )
  if (control.kind === "choice")
    return (
      <div className={row}>
        <label htmlFor={id} className="flex-1">{control.label}</label>
        <select id={id} value={String(value)} onChange={(e) => onChange(control.options.find((o) => String(o) === e.target.value))} className="h-8 max-w-44 rounded-md border bg-paper px-2 hover:border-quiet">
          {control.options.map((o) => <option key={o} value={String(o)}>{o}</option>)}
        </select>
      </div>
    )
  if (control.kind === "text")
    return (
      <div className={row}>
        <label htmlFor={id} className="w-28 shrink-0">{control.label}</label>
        <input id={id} value={String(value)} onChange={(e) => onChange(e.target.value)} className="h-8 w-full min-w-0 rounded-md border bg-transparent px-2 hover:border-quiet" />
      </div>
    )
  const places = String(control.step).split(".")[1]?.length ?? 0
  return (
    <div className={row}>
      <label htmlFor={id} className="w-36 shrink-0">{control.label}</label>
      <input
        id={id}
        type="range"
        min={control.min}
        max={control.max}
        step={control.step}
        value={value as number}
        aria-valuetext={`${value}${control.unit ?? ""}`}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        className="w-full min-w-0"
      />
      <output htmlFor={id} className="w-14 shrink-0 text-right text-quiet tabular-nums">{(value as number).toFixed(places)}{control.unit}</output>
    </div>
  )
}

export function Controls({ controls, values, onChange }: { controls: Control[]; values: Values; onChange: (path: string, value: unknown) => void }) {
  return (
    <div className="grid gap-x-12 md:grid-cols-2">
      {controls.map((c) => <Field key={c.path} control={c} value={getPath(values, c.path) ?? c.default} onChange={(v) => onChange(c.path, v)} />)}
    </div>
  )
}
