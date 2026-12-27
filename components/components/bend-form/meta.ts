import type { Meta } from "@/lib/types"

export default {
  description: "An email sign-up form whose bar bends towards the pointer, with the text you type following the curve.",
  controls: { bend: { label: "Bends" } },
  needs: ["Tailwind CSS 4"],
  background: "#0b0b0d",
} satisfies Meta
