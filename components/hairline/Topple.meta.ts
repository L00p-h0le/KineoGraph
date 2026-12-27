import type { Meta } from "@/lib/types"

export default {
  description: "Four line-drawn cards in a row. Point at one and those in front of it tip over and fade away.",
  props: { className: "w-full max-w-xl", play: true },
  controls: {
    intensity: { label: "Gap", min: 0, max: 1, step: 0.01, default: 0.5 },
    play: { label: "Plays by itself" },
    tone: { default: "blue" },
  },
  background: "#08090a",
  needs: ["Tailwind CSS 4"],
} satisfies Meta
