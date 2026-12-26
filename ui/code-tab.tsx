import Link from "next/link"
import { installCommand, licenceLine } from "@/lib/usage"
import type { Entry } from "@/lib/types"
import { CopyButton } from "./copy-button"

export function Block({ title, copy, label, html, className = "", children }: { title: string; copy: () => string; label: string; html?: string; className?: string; children?: React.ReactNode }) {
  return (
    <figure className="overflow-hidden rounded-lg border bg-raised">
      <figcaption className="flex h-11 items-center justify-between border-b pr-1.5 pl-4 font-mono text-xs text-quiet">
        {title}
        <CopyButton text={copy} label={label} className="font-sans text-sm">Copy</CopyButton>
      </figcaption>
      {/* The HTML is made on the server from the component's own files, which only the owner adds. */}
      {html ? <div tabIndex={0} role="region" aria-label={title} className={`code ${className}`} dangerouslySetInnerHTML={{ __html: html }} /> : <div tabIndex={0} role="region" aria-label={title} className={`code ${className}`}><pre>{children}</pre></div>}
    </figure>
  )
}

export function CodeTab({ entry, html }: { entry: Entry; html: Record<string, string> }) {
  const install = installCommand(entry)
  const others = entry.files.filter((f) => f.code === null)
  return (
    <div className="space-y-5">
      <div className="space-y-1 text-quiet">
        {entry.needs.length > 0 && <p>Needs {entry.needs.join(", ")}.</p>}
        <p>
          {install ? "Install its packages, then put" : "No packages to install. Put"} {entry.files.length === 1 ? "this file" : `these ${entry.files.length} files together`} in your project.
        </p>
        {others.length > 0 && <p>It also uses {others.map((f) => f.name).join(", ")}.</p>}
      </div>
      {install && <Block title="Terminal" copy={() => install} label="Copy install command">{install}</Block>}
      {entry.files.filter((f) => f.code !== null).map((f) => (
        <Block key={f.name} title={f.name} copy={() => f.code!} label={`Copy ${f.name}`} html={html[f.name]} className="max-h-[32rem]" />
      ))}
      <p className="text-quiet">
        {licenceLine} <Link href="/license" className="text-ink underline decoration-quiet underline-offset-4">Read the licence</Link>
      </p>
    </div>
  )
}
