export const categories = {
  animations: "Animations",
  "text-animations": "Text animations",
  "micro-interactions": "Micro interactions",
  backgrounds: "Backgrounds",
  components: "Components",
  hairline: "Hairline",
} as const
export type Category = keyof typeof categories

export type ControlOptions = {
  label?: string
  min?: number
  max?: number
  step?: number
  unit?: string
  default?: string | number | boolean
}

/** The optional `meta.ts` beside a component. Everything here overrides what is read from the code. */
export type Meta = {
  name?: string
  description?: string
  /** Values to show the component with, such as sample images or text. */
  props?: Record<string, unknown>
  /** Fields inside an object prop are written "settings.width". `false` hides a control. */
  controls?: Record<string, ControlOptions | false>
  /** The colour behind a component that has none of its own. */
  background?: string
  /** The height used in the usage example, for components that fill their container. */
  height?: string
  /** Requirements the imports do not show, such as "Tailwind CSS 4". */
  needs?: string[]
}

export type Prop = {
  path: string
  type: string
  required: boolean
  description?: string
  kind: "boolean" | "choice" | "number" | "text" | "object" | "function" | "other"
  options?: (string | number)[]
  default?: unknown
  /** The default as written in the code, for showing. */
  defaultText?: string
}

export type Control = { path: string; label: string; unit?: string } & (
  | { kind: "boolean"; default: boolean }
  | { kind: "text"; default: string }
  | { kind: "choice"; default: string | number; options: (string | number)[] }
  | { kind: "number"; default: number; min: number; max: number; step: number }
)

/** `code` is null for images, fonts and video. */
export type SourceFile = { name: string; code: string | null }

export type Entry = {
  slug: string
  name: string
  description: string
  category: Category
  /** ISO date and time the component was first seen. */
  added: string
  exportName: string
  isDefault: boolean
  importPath: string
  files: SourceFile[]
  packages: { name: string; version: string }[]
  props: Prop[]
  inheritsHtml: boolean
  controls: Control[]
  initial: Record<string, unknown>
  background: string
  height?: string
  needs: string[]
  /** Changes when the component's files or sample values change. */
  hash: string
}

export type Problem = { category: Category; name: string; file: string; message: string }
export type Registry = { entries: Entry[]; problems: Problem[] }
