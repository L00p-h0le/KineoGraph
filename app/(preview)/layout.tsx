import type { Metadata } from "next"
import { GeistSans } from "geist/font/sans"
import "./preview.css"

export const metadata: Metadata = { robots: { index: false } }

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${GeistSans.variable}`}>
      <body>{children}</body>
    </html>
  )
}
