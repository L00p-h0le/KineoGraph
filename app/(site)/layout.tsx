import type { Metadata, Viewport } from "next"
import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"
import { site } from "@/site.config"
import { Header } from "@/ui/header"
import "./globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: ${site.headline}`, template: `%s · ${site.name}` },
  description: site.description,
  openGraph: { type: "website", siteName: site.name },
  twitter: { card: "summary_large_image" },
}
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
    { media: "(prefers-color-scheme: light)", color: "#e5e5e3" },
  ],
}

// Runs before anything is drawn, so the page never shows the wrong theme first.
const theme = `(() => {
  const system = matchMedia("(prefers-color-scheme: light)")
  const set = () => {
    let saved
    try { saved = JSON.parse(localStorage.getItem("theme")) } catch {}
    document.documentElement.dataset.theme = saved === "light" || saved === "dark" ? saved : system.matches ? "light" : "dark"
  }
  set()
  system.addEventListener("change", set)
})()`

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-paper">
          Skip to content
        </a>
        <Header />
        {children}
      </body>
    </html>
  )
}
