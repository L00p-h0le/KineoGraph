import { Fragment } from "react"

const token = /("[^"]*")|\b(import|from|export|default|function|return)\b|\b(\d+(?:\.\d+)?)\b/g

/** Colours the short example. It changes as settings do, so it is done here and not by the server. */
export function Usage({ code }: { code: string }) {
  let at = 0
  const parts: React.ReactNode[] = []
  for (const m of code.matchAll(token)) {
    parts.push(code.slice(at, m.index))
    parts.push(<span style={{ color: m[1] ? "var(--code-string)" : m[2] ? "var(--quiet)" : "var(--code-number)" }}>{m[0]}</span>)
    at = m.index + m[0].length
  }
  parts.push(code.slice(at))
  return parts.map((part, i) => <Fragment key={i}>{part}</Fragment>)
}
