import type { Meta } from "@/lib/types"

export default {
  description: "The first Macintosh in fine lines. It smiles until you draw on its screen, then the marks fade and the smile returns.",
  props: { className: "w-full max-w-xl", play: true },
  controls: {
    intensity: { label: "Afterglow", min: 0, max: 1, step: 0.01, default: 0.5 },
    play: { label: "Plays by itself" },
    tone: { default: "grey" },
  },
  background: "#08090a",
  needs: ["Tailwind CSS 4"],
} satisfies Meta
