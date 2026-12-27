import type { Meta } from "@/lib/types"

export default {
  description: "A wall of 48 line-drawn cubes that turn to look at the pointer.",
  props: { className: "w-full max-w-xl", play: true },
  controls: {
    intensity: { label: "Reach", min: 0, max: 1, step: 0.01, default: 0.5 },
    play: { label: "Plays by itself" },
    tone: { default: "grey" },
  },
  background: "#08090a",
  needs: ["Tailwind CSS 4"],
} satisfies Meta
