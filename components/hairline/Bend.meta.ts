import type { Meta } from "@/lib/types"

export default {
  description: "A sign-up bar in fine lines that arches up wherever you point, with its envelope and button riding the curve.",
  props: { className: "w-full max-w-xl", play: true },
  controls: {
    intensity: { label: "Arch height", min: 0, max: 1, step: 0.01, default: 0.5 },
    play: { label: "Plays by itself" },
    tone: { default: "grey" },
  },
  background: "#08090a",
  needs: ["Tailwind CSS 4"],
} satisfies Meta
