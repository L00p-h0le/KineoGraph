import Link from "next/link"

export default function NotFound() {
  return (
    <main id="content" className="mx-auto max-w-xl px-6 py-32">
      <h1 className="text-2xl font-medium tracking-tight">There is no page here</h1>
      <p className="mt-2 text-quiet">The component may have been renamed or removed.</p>
      <Link href="/components" className="mt-6 inline-block underline decoration-line underline-offset-4 hover:decoration-ink">
        Browse all components
      </Link>
    </main>
  )
}
