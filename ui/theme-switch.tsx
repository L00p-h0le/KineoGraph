"use client"

import { writeStore } from "@/lib/store"
import { Icon } from "./icons"

export function ThemeSwitch() {
  return (
    <button
      type="button"
      className="grid size-9 place-items-center rounded-md text-quiet hover:text-ink"
      onClick={() => {
        const next = document.documentElement.dataset.theme === "light" ? "dark" : "light"
        document.documentElement.dataset.theme = next
        writeStore("theme", next)
      }}
    >
      {/* Which one shows is decided in CSS, because the server cannot know the theme. */}
      <span className="light:hidden"><Icon name="sun" /><span className="sr-only">Switch to light theme</span></span>
      <span className="hidden light:block"><Icon name="moon" /><span className="sr-only">Switch to dark theme</span></span>
    </button>
  )
}
