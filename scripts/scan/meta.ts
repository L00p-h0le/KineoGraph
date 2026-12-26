import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, relative, resolve, sep } from "node:path"
import ts from "typescript"
import type { Meta } from "../../lib/types.ts"

/** Runs a meta.ts. Pictures and other files become `{ src: "/photo.png" }`, as they would in the site. */
export function readMeta(file: string, root = dirname(file)): Meta {
  const { outputText, diagnostics } = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  })
  if (diagnostics?.length) throw new Error(ts.flattenDiagnosticMessageText(diagnostics[0].messageText, " "))
  const exports: { default?: Meta } = {}
  const load = (spec: string): unknown => {
    if (!spec.startsWith(".")) return createRequire(file)(spec)
    const path = resolve(dirname(file), spec)
    const code = [path, `${path}.ts`, `${path}.tsx`].find((p) => /\.tsx?$/.test(p) && existsSync(p))
    if (code) return readMeta(code, root)
    if (!existsSync(path)) throw new Error(`"${spec}" was not found`)
    return { __esModule: true, default: { src: "/" + relative(root, path).split(sep).join("/") } }
  }
  new Function("require", "exports", "module", outputText)(load, exports, { exports })
  return file.endsWith("meta.ts") ? (exports.default ?? {}) : (exports as Meta)
}
