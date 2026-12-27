import type { Meta } from "@/lib/types"

export default {
  description: "A stack of picture cards in depth. Point at one and those in front of it topple away.",
  props: { label: "Skies", className: "max-w-md" },
  controls: { label: false },
  needs: ["Tailwind CSS 4", "your own pictures in place of the four in sample-cards.tsx"],
  background: "#0b0b0d",
} satisfies Meta
