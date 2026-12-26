import type { NextConfig } from "next"

export default {
  devIndicators: false,
  turbopack: {
    rules: Object.fromEntries(["glsl", "vert", "frag", "wgsl"].map((ext) => [`*.${ext}`, { type: "text" as const }])),
  },
} satisfies NextConfig
