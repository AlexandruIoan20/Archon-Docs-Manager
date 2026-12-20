export const MIN_ZOOM = 0.3
export const MAX_ZOOM = 2
export const ZOOM_STEP = 0.1

export interface ZoomLimits {
  min: number
  max: number
}

/** The diagram canvas (React Flow): 30%–200%. */
export const CANVAS_ZOOM: ZoomLimits = { min: MIN_ZOOM, max: MAX_ZOOM }

/** The Mermaid preview: an SVG, sharp at any size, so 10%–1000%. */
export const PREVIEW_ZOOM: ZoomLimits = { min: 0.1, max: 10 }

/**
 * Step sizes by zoom band: 10% up to 200%, 50% up to 500%, then 100%.
 * Each band's end is a multiple of the next band's step.
 */
const STEP_BANDS: readonly { upTo: number; step: number }[] = [
  { upTo: 2, step: ZOOM_STEP },
  { upTo: 5, step: 0.5 },
  { upTo: Infinity, step: 1 }
]

const EPSILON = 1e-6

export function clampZoom(zoom: number, limits: ZoomLimits = CANVAS_ZOOM): number {
  return Math.min(limits.max, Math.max(limits.min, zoom))
}

/** The next step up (`1`) or down (`-1`), snapped to the step and kept in range. */
export function stepZoom(
  zoom: number,
  direction: 1 | -1,
  limits: ZoomLimits = CANVAS_ZOOM
): number {
  // Going up from a band's end uses the next band's step; going down, its own.
  const band = STEP_BANDS.find(({ upTo }) =>
    direction === 1 ? zoom < upTo - EPSILON : zoom <= upTo + EPSILON
  )
  const step = (band ?? STEP_BANDS[STEP_BANDS.length - 1]).step
  const steps = zoom / step
  // A zoom between steps goes to the neighbouring step, not one further.
  const next = direction === 1 ? Math.floor(steps + EPSILON) + 1 : Math.ceil(steps - EPSILON) - 1
  return clampZoom(Math.round(next * step * 100) / 100, limits)
}

/** Ctrl/⌘ + wheel: a smooth zoom proportional to the wheel delta. */
export function wheelZoom(zoom: number, deltaY: number, limits: ZoomLimits): number {
  return clampZoom(zoom * Math.exp(-deltaY * 0.002), limits)
}
