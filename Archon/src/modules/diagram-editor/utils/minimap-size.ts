import { MINIMAP_SIZE } from '@/core/constants/layout.constants'

export interface Size {
  width: number
  height: number
}

type Side = keyof Size

/**
 * The size the minimap is shown at: the one asked for, within its limits and
 * no larger than its share of the canvas. An unmeasured canvas (0) counts as
 * roomy. The smallest size wins over the share: the canvas then hides the
 * minimap instead (see `CanvasOverlays`).
 */
export function clampMinimapSize(desired: Size, canvas: Size): Size {
  const side = (key: Side): number => {
    const share = canvas[key] > 0 ? Math.floor(canvas[key] * MINIMAP_SIZE.maxCanvasShare) : Infinity
    const max = Math.min(MINIMAP_SIZE.max[key], share)
    return Math.round(Math.max(MINIMAP_SIZE.min[key], Math.min(desired[key], max)))
  }
  return { width: side('width'), height: side('height') }
}

/**
 * The size after dragging the top-left corner by `delta`: left and up grow it.
 * `keepRatio` (Shift) follows the axis dragged further, in proportion.
 */
export function resizeFromTopLeft(
  start: Size,
  delta: { x: number; y: number },
  { keepRatio = false }: { keepRatio?: boolean } = {}
): Size {
  const width = start.width - delta.x
  const height = start.height - delta.y
  if (!keepRatio) return { width: Math.round(width), height: Math.round(height) }
  const ratio = start.width / start.height
  return Math.abs(delta.x) / start.width >= Math.abs(delta.y) / start.height
    ? { width: Math.round(width), height: Math.round(width / ratio) }
    : { width: Math.round(height * ratio), height: Math.round(height) }
}
