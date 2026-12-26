"use client"

import { useEffect, useState } from "react"

export function CopyButton({ text, label, children, done = "Copied", className = "" }: {
  text: () => string
  /** What a screen reader says, when the visible words are not enough. */
  label?: string
  children: React.ReactNode
  done?: string
  className?: string
}) {
  const [result, setResult] = useState<string>()
  useEffect(() => {
    if (!result) return
    const timer = setTimeout(() => setResult(undefined), 1800)
    return () => clearTimeout(timer)
  }, [result])
  return (
    <button
      type="button"
      aria-label={result ? undefined : label}
      className={`h-8 rounded-md px-2.5 whitespace-nowrap text-quiet hover:text-ink ${className}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text())
          setResult(done)
        } catch {
          setResult("Could not copy")
        }
      }}
    >
      <span aria-live="polite">{result ?? children}</span>
    </button>
  )
}
