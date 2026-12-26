import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { Metadata } from "next"
import { licenceLine } from "@/lib/usage"

export const metadata: Metadata = { title: "Licence", description: licenceLine }

export default function LicencePage() {
  const text = readFileSync(join(process.cwd(), "LICENSE.md"), "utf8")
  return (
    <main id="content" className="mx-auto max-w-2xl px-4 py-12 sm:px-8 lg:py-20">
      <h1 className="text-3xl font-medium tracking-tight">Licence</h1>
      {text.includes("Your name here") && <p className="mt-4 rounded-md border px-4 py-3">Draft: this text is waiting for approval and a name.</p>}
      <p className="mt-6">Every component here is free to use.</p>
      <ul className="mt-4 list-disc space-y-2 pl-5 marker:text-quiet">
        <li>Use them in your own projects and in paid work for clients.</li>
        <li>Change them however you like.</li>
        <li>Keep the licence text with the code when you pass the code on.</li>
        <li>Do not sell the components themselves, alone, in a bundle or as a component library.</li>
      </ul>
      <p className="mt-4 text-quiet">That is the short version. The full text below is what counts: the MIT licence with the Commons Clause.</p>
      <div className="mt-12 space-y-4 border-t pt-10 text-quiet">
        {text.trim().split(/\n{2,}/).map((part) =>
          part.startsWith("# ")
            ? <h2 key={part} className="pt-4 text-lg font-medium tracking-tight text-ink first:pt-0">{part.slice(2)}</h2>
            : <p key={part}>{part}</p>,
        )}
      </div>
    </main>
  )
}
