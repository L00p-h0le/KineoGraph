import type { Meta } from "@/lib/types"

export default {
  description: "A ribbon of colour that turns slowly in space, with its colours drifting along it.",
  height: "24rem",
  needs: ["Tailwind CSS 4"],
  controls: {
    controls: false,
    storageKey: false,
    paused: false,
    "settings.dark": { label: "Dark background", default: true },
    "settings.bloom": { label: "Glow", default: true },
    "settings.lines": { label: "Fine lines", default: false },
    "settings.rotation": { label: "Rotation speed", min: 0, max: 3, step: 0.05, unit: "×", default: 1 },
    "settings.drift": { label: "Colour flow speed", min: 0, max: 3, step: 0.05, unit: "×", default: 1 },
    "settings.width": { label: "Ring thickness", min: 50, max: 150, step: 1, unit: "%", default: 100 },
    "settings.palette": { label: "Palette", default: "Spectrum" },
  },
} satisfies Meta
