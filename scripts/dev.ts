import { spawn } from "node:child_process"
import { watch } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { scanProject } from "./scan/index.ts"

const project = join(import.meta.dirname, "..")

async function rescan() {
  try {
    const { entries, problems } = await scanProject()
    console.log(`[components] ${entries.length} ready${problems.length ? `, ${problems.length} with a problem` : ""}`)
    for (const p of problems) console.log(`[components] components/${p.file}: ${p.message}`)
  } catch (error) {
    // A half-saved file should not stop the server. The next save tries again.
    console.error("[components]", error)
  }
}

await rescan()
let timer: NodeJS.Timeout | undefined
watch(join(project, "components"), { recursive: true }, () => {
  clearTimeout(timer)
  timer = setTimeout(rescan, 150)
})

const next = spawn(process.execPath, [createRequire(import.meta.url).resolve("next/dist/bin/next"), "dev", ...process.argv.slice(2)], { cwd: project, stdio: "inherit" })
next.on("exit", (code) => process.exit(code ?? 0))
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => next.kill(signal))
