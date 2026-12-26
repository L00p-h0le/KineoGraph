import { useSyncExternalStore } from "react"

const now = Date.now()
const never = () => () => {}

/** Null in the page as it was built, because that may have been weeks ago. */
export const useNow = (): number | null => useSyncExternalStore(never, () => now, () => null)
