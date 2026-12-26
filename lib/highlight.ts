import "server-only"
import { createCssVariablesTheme, createHighlighter } from "shiki"

const theme = createCssVariablesTheme({ name: "site", variablePrefix: "--shiki-" })
const languages: Record<string, string> = { tsx: "tsx", ts: "ts", js: "js", jsx: "jsx", css: "css", json: "json", glsl: "glsl", vert: "glsl", frag: "glsl", wgsl: "wgsl", svg: "xml" }
const highlighter = createHighlighter({ themes: [theme], langs: [...new Set(Object.values(languages))] })

export async function highlight(name: string, code: string) {
  return (await highlighter).codeToHtml(code.trimEnd(), { lang: languages[name.split(".").pop()!] ?? "text", theme: "site" })
}
