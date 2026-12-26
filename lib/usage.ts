import { getPath, setPath } from "./controls.ts"
import type { Entry } from "./types.ts"

export const licenceLine = "Free to use anywhere, including client work. Not for resale as a component library."

function print(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(print).join(", ")}]`
  if (value && typeof value === "object") {
    const fields = Object.entries(value).map(([k, v]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${print(v)}`)
    return fields.length ? `{ ${fields.join(", ")} }` : "{}"
  }
  return JSON.stringify(value) ?? "undefined"
}

function attribute(name: string, value: unknown) {
  if (value === true) return name
  if (typeof value === "string" && !/["{}\\\n&<>]/.test(value)) return `${name}="${value}"`
  return `${name}={${print(value)}}`
}

/** Only the props whose settings differ from where they started. An object prop keeps its other fields. */
export function changedProps(entry: Entry, values: Record<string, unknown>): Record<string, unknown> {
  let out: Record<string, unknown> = {}
  for (const control of entry.controls) {
    const value = getPath(values, control.path)
    if (value === undefined || value === control.default) continue
    const [top] = control.path.split(".")
    if (control.path !== top && !(top in out)) {
      const whole = entry.initial[top] ?? entry.props.find((p) => p.path === top)?.default
      if (whole) out = { ...out, [top]: whole }
    }
    out = setPath(out, control.path, value)
  }
  return out
}

export function usageCode(entry: Entry, values: Record<string, unknown>): string {
  const file = `./${entry.files[0].name.replace(/\.tsx$/, "")}`
  const attributes = Object.entries({ ...entry.initial, ...changedProps(entry, values) }).map(([name, value]) => attribute(name, value))
  const tag = `<${[entry.exportName, ...attributes].join(" ")} />`
  const body = entry.height ? `    <div style={{ height: ${JSON.stringify(entry.height)} }}>\n      ${tag}\n    </div>` : `    ${tag}`
  return `import ${entry.isDefault ? entry.exportName : `{ ${entry.exportName} }`} from "${file}"

export default function Example() {
  return (
${body}
  )
}
`
}

export function installCommand(entry: Entry): string | null {
  return entry.packages.length ? `npm install ${entry.packages.map((p) => p.name).join(" ")}` : null
}

export function promptText(entry: Entry, values: Record<string, unknown>): string {
  const install = installCommand(entry)
  const pictures = entry.files.filter((f) => f.code === null).map((f) => f.name)
  return [
    `Add the "${entry.name}" component to my React project.`,
    [
      "Steps:",
      "- Create the files below together in one folder, keeping their names and contents exactly as given.",
      install && `- Install its packages: ${install}`,
      entry.needs.length && `- It needs: ${entry.needs.join(", ")}`,
      pictures.length && `- It also uses these files, which I will add myself: ${pictures.join(", ")}`,
      "- Then use it as in the example, adjusting the import path to where you put it.",
    ].filter(Boolean).join("\n"),
    ...entry.files.filter((f) => f.code !== null).map((f) => `File: ${f.name}\n\`\`\`${f.name.split(".").pop()}\n${f.code!.trimEnd()}\n\`\`\``),
    `Example:\n\`\`\`tsx\n${usageCode(entry, values).trimEnd()}\n\`\`\``,
    `Licence: ${licenceLine}`,
  ].join("\n\n")
}
