import { notFound } from "next/navigation"
import { entries } from "@/lib/registry"
import { Stage } from "./stage"

export const generateStaticParams = () => entries.map(({ slug }) => ({ slug }))

export default async function PreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const entry = entries.find((e) => e.slug === slug)
  if (!entry) notFound()
  return (
    <main style={{ height: "100%", background: entry.background, ...(!entry.height && { display: "grid", placeItems: "center" }) }}>
      <Stage slug={slug} />
    </main>
  )
}
