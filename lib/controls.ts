import type { Control, Meta, Prop } from "./types.ts"

const never = new Set(["className", "style", "children", "ref"])

const label = (path: string) => {
  const name = path.split(".").pop()!.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase()
  return name[0].toUpperCase() + name.slice(1)
}

/** A step that gives about a hundred stops: 0.01, 0.1, 1 and so on. */
const stepFor = (value: number, range: number) =>
  Number.isInteger(value) && Math.abs(value) >= 5 ? 1 : 10 ** Math.floor(Math.log10(range / 40))

export function getPath(values: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], values)
}

export function setPath(values: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
  const [key, ...rest] = path.split(".")
  const inner = rest.length ? setPath((values[key] as Record<string, unknown>) ?? {}, rest.join("."), value) : value
  return { ...values, [key]: inner }
}

/** A setting is only offered when its starting value is known, so the panel never shows something untrue. */
export function deriveControls(props: Prop[], meta: Meta = {}): Control[] {
  return props.flatMap((prop): Control[] => {
    const options = meta.controls?.[prop.path]
    if (options === false || never.has(prop.path)) return []
    const start = options?.default ?? getPath(meta.props ?? {}, prop.path) ?? prop.default
    const base = { path: prop.path, label: options?.label ?? label(prop.path), ...(options?.unit && { unit: options.unit }) }

    if (prop.kind === "boolean") {
      if (typeof start !== "boolean" && prop.path.includes(".")) return []
      return [{ ...base, kind: "boolean", default: start === true }]
    }
    if (prop.kind === "choice" && prop.options && prop.options.includes(start as string))
      return [{ ...base, kind: "choice", default: start as string, options: prop.options }]
    if (prop.kind === "text" && typeof start === "string") return [{ ...base, kind: "text", default: start }]
    if (prop.kind === "number" && typeof start === "number") {
      const min = options?.min ?? Math.min(0, start * 2)
      const max = options?.max ?? (start > 0 ? start * 2 : start < 0 ? 0 : 1)
      return [{ ...base, kind: "number", default: start, min, max, step: options?.step ?? stepFor(start, max - min) }]
    }
    return []
  })
}
