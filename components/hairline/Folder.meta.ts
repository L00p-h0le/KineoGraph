import type { Meta } from "@/lib/types"

export default {
  description: "A line-drawn folder that opens further the higher you reach, and lifts the sheet under the pointer.",
  props: { className: "w-full max-w-xl", play: true },
  controls: {
    intensity: { label: "Opening", min: 0, max: 1, step: 0.01, default: 0.5 },
    play: { label: "Plays by itself" },
    tone: { default: "blue" },
  },
  background: "#08090a",
  needs: ["Tailwind CSS 4"],
} satisfies Meta
