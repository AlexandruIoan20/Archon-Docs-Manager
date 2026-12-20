import { MINIMAP_SIZE } from '@/core/constants/layout.constants'

/** Below this canvas size the minimap hides (it can be shown on demand). */
export const MINIMAP_MIN = { width: 560, height: 360 }

/** Below this canvas width the hint moves up, clear of the zoom controls (default minimap). */
export const HINT_RAISE_BELOW = 640

/**
 * Whether the centred hint moves up, clear of the zoom controls and the
 * minimap: a minimap wider than the default needs that much more room on
 * the right, hence twice as much canvas around the centre.
 */
export function hintRaised(canvasWidth: number, minimapWidth: number): boolean {
  if (canvasWidth <= 0) return false
  const extra = Math.max(0, minimapWidth - MINIMAP_SIZE.default.width)
  return canvasWidth < HINT_RAISE_BELOW + 2 * extra
}
