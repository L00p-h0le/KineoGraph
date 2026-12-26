import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { neighbours, related } from "@/lib/catalogue"
import { highlight } from "@/lib/highlight"
import { briefs, entries } from "@/lib/registry"
import { categories } from "@/lib/types"
import { site } from "@/site.config"
import { Card } from "@/ui/card"
import { Playground } from "@/ui/playground"
import { PropsTable } from "@/ui/props-table"

type Params = { params: Promise<{ slug: string }> }

export const generateStaticParams = () => entries.map(({ slug }) => ({ slug }))

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const entry = entries.find((e) => e.slug === slug)
  if (!entry) return {}
  const media = briefs.find((e) => e.slug === slug)?.media
  return {
    title: entry.name,
    description: entry.description || site.description,
    ...(media && { openGraph: { type: "website", siteName: site.name, images: { url: `/previews/${slug}/landscape.webp?v=${media}`, width: 960, height: 600, alt: `${entry.name} preview` } } }),
  }
}

export default async function ComponentPage({ params }: Params) {
  const { slug } = await params
  const entry = entries.find((e) => e.slug === slug)
  if (!entry) notFound()
  const { previous, next } = neighbours(briefs, slug)
  const media = briefs.find((e) => e.slug === slug)?.media
  const others = related(briefs, slug)
  const html = Object.fromEntries(await Promise.all(entry.files.flatMap((f) => (f.code === null ? [] : [highlight(f.name, f.code).then((h) => [f.name, h])]))))

  return (
    <>
      <Link href={`/components?category=${entry.category}`} className="text-quiet hover:text-ink">{categories[entry.category]}</Link>
      <h1 className="mt-1 text-3xl font-medium tracking-tight">{entry.name}</h1>
      {entry.description && <p className="mt-2 max-w-prose text-quiet">{entry.description}</p>}
      <Playground key={slug} entry={entry} still={media && `/previews/${slug}/landscape.webp?v=${media}`} html={html} previous={previous?.slug} next={next?.slug} />
      <PropsTable entry={entry} />
      {others.length > 0 && (
        <section className="mt-16">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-medium tracking-tight">More {categories[entry.category].toLowerCase()}</h2>
            <Link href={`/components?category=${entry.category}`} className="text-quiet hover:text-ink">View all</Link>
          </div>
          <div className="mt-4 grid gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
            {others.map((e) => <Card key={e.slug} entry={e} />)}
          </div>
        </section>
      )}
      {(previous || next) && (
        <nav aria-label="Previous and next" className="mt-16 flex justify-between gap-6 border-t pt-5">
          {previous && <Link href={`/components/${previous.slug}`} rel="prev" className="group"><span className="block text-quiet">Previous</span><span className="underline-offset-4 group-hover:underline">{previous.name}</span></Link>}
          {next && <Link href={`/components/${next.slug}`} rel="next" className="group ml-auto text-right"><span className="block text-quiet">Next</span><span className="underline-offset-4 group-hover:underline">{next.name}</span></Link>}
        </nav>
      )}
    </>
  )
}
