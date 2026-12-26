// What the page and the live preview inside it say to each other.
export type ToFrame = { type: "props"; values: Record<string, unknown> } | { type: "pause"; paused: boolean } | { type: "replay" }
export type FrameKey = "[" | "]" | "Escape"
export type FromFrame = { type: "ready" } | { type: "error"; message: string } | { type: "key"; key: FrameKey }

/** The key, unless the visitor is typing or using a shortcut of their own. */
export function frameKey(event: KeyboardEvent): FrameKey | null {
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return null
  if (event.target instanceof HTMLElement && event.target.closest("input:not([type=range], [type=radio]), textarea, select, [contenteditable]")) return null
  return event.key === "[" || event.key === "]" || event.key === "Escape" ? event.key : null
}
