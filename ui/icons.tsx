import type { Category } from "@/lib/types"

const paths = {
  all: "M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z",
  animations: "M2 11c2.5 0 3-7 6-7s3.5 7 6 7M2 13.5h12",
  "text-animations": "M3 4V2.8h7V4M6.5 2.8V13M5 13h3M12.5 6v7",
  "micro-interactions": "M6 6l7 2.6-3 1.2L8.8 13zM6 2v1.6M2 6h1.6M3.2 3.2l1.1 1.1",
  backgrounds: "M2.5 3h11v10h-11zM2.5 10.5l3.5-3 2.6 2.2 2-1.6 2.9 2.4",
  components: "M2.5 3h11v4h-11zM2.5 9.5h6V13h-6zM11 9.5h2.5V13H11z",
  hairline: "M8 2l5.2 3v6L8 14l-5.2-3V5zM2.8 5 8 8l5.2-3M8 8v6",
  search: "M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM10.4 10.4 13.5 13.5",
  heart: "M8 13.2S2.5 10 2.5 6.3A2.8 2.8 0 0 1 8 5.2a2.8 2.8 0 0 1 5.5 1.1C13.5 10 8 13.2 8 13.2z",
  desktop: "M2 3h12v8H2zM6 13.5h4",
  tablet: "M3.5 2h9v12h-9zM7.2 12h1.6",
  phone: "M4.8 2h6.4v12H4.8zM7.4 12h1.2",
  replay: "M13 8a5 5 0 1 1-1.6-3.7M13 2.5v2.4h-2.4",
  menu: "M2.5 5h11M2.5 8h11M2.5 11h7",
  close: "M4 4l8 8M12 4l-8 8",
  sun: "M8 10.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM8 1.5v1.3M8 13.2v1.3M1.5 8h1.3M13.2 8h1.3M3.4 3.4l.9.9M11.7 11.7l.9.9M12.6 3.4l-.9.9M4.3 11.7l-.9.9",
  moon: "M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8z",
} satisfies Record<Category | string, string>

export function Icon({ name, filled }: { name: keyof typeof paths; filled?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={paths[name]} />
    </svg>
  )
}
