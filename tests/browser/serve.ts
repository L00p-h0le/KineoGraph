// Runs the site from a temporary copy with Spectrum Ring and a few made-up components, so tests never touch the real ones or depend on how many there are.
import { spawn } from "node:child_process"
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

const project = join(import.meta.dirname, "../..")
const site = join(project, "tests/.tmp/site")
rmSync(site, { recursive: true, force: true })
mkdirSync(site, { recursive: true })
for (const item of ["app", "components/backgrounds/spectrum-ring", "data", "lib", "public", "scripts", "ui", "next.config.ts", "package.json", "postcss.config.mjs", "site.config.ts", "tsconfig.json", "types.d.ts", "LICENSE.md"])
  try {
    cpSync(join(project, item), join(site, item), { recursive: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
  }

const plain = (name: string, colour: string) => `export function ${name}({ size = 2, loop }: { size?: number; loop?: boolean }) {
  return <div style={{ background: "${colour}", height: "100%" }} data-size={size} data-loop={String(!!loop)}>${name}</div>
}`
const extra: Record<string, string> = {
  "animations/fragile/Fragile.tsx": `export function Fragile({ explode = false }: { explode?: boolean }) {
  if (explode) throw new Error("Boom")
  return <p>Still here</p>
}`,
  "text-animations/ticker/Ticker.tsx": `import { useEffect, useRef } from "react"
export function Ticker({ label = "Frames" }: { /** Shown before the count. */ label?: string }) {
  const out = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let id = 0, n = 0
    Promise.reject(new DOMException("The play() request was interrupted", "AbortError"))
    const tick = () => { out.current!.textContent = String(++n); id = requestAnimationFrame(tick) }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])
  return <p>{label} <span ref={out} data-testid="count" /></p>
}`,
  "backgrounds/plain-red/PlainRed.tsx": plain("PlainRed", "#a33"),
  "backgrounds/plain-green/PlainGreen.tsx": plain("PlainGreen", "#383"),
  "backgrounds/plain-blue/PlainBlue.tsx": plain("PlainBlue", "#339"),
  "animations/unfinished/Unfinished.tsx": `export function Unfinished({ text }: { text: string }) { return <p>{text}</p> }`,
}
for (const [name, code] of Object.entries(extra)) {
  mkdirSync(dirname(join(site, "components", name)), { recursive: true })
  writeFileSync(join(site, "components", name), code)
}
const server = spawn(process.execPath, ["scripts/dev.ts", "-p", process.argv[2]], { cwd: site, stdio: "inherit" })
server.on("exit", (code) => process.exit(code ?? 0))
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => server.kill(signal))
