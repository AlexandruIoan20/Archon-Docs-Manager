/**
 * The numbers the node stylesheets lay text out with. `nodes.css` and `c4.css`
 * declare them as CSS variables (`--node-*`, `--c4-*`), and `node-fit` sizes
 * nodes from the same values; a test keeps the two in step.
 */

export interface FontSpec {
  size: number
  weight: number
  /** A multiple of `size`, as in CSS. */
  lineHeight: number
}

/** `--font-sans` without its fallbacks: the bundled Inter is what the canvas draws with. */
export const NODE_FONT_FAMILY = "'Inter Variable', ui-sans-serif, system-ui, sans-serif"

/** SOAR rectangles (trigger, action, integration, element). */
export const SOAR_METRICS = {
  padX: 12,
  iconSize: 28,
  gap: 10,
  border: 1.5,
  title: { size: 13, weight: 600, lineHeight: 1.3 },
  subtitle: { size: 11, weight: 400, lineHeight: 1.35 }
} as const

/** The decision diamond: icon over the title, no subtitle. */
export const DIAMOND_METRICS = {
  padX: 16,
  iconSize: 22,
  gap: 2,
  title: { size: 11, weight: 600, lineHeight: 1.3 }
} as const

/** C4 elements: name, type line and description, centred. */
export const C4_METRICS = {
  padX: 14,
  padY: 10,
  gap: 2,
  border: 1.5,
  descriptionGap: 4,
  /** A description wraps at this width before it widens the node further. */
  textMax: 260,
  name: { size: 13, weight: 600, lineHeight: 1.3 },
  type: { size: 10.5, weight: 400, lineHeight: 1.35 },
  description: { size: 11, weight: 400, lineHeight: 1.35 },
  /** Person: where the body starts under the head, and its extra top padding. */
  personBodyTop: 44,
  personPadTop: 16,
  headSize: 56,
  /** Database: the body starts under the cylinder's top rim. */
  cylinderPadTop: 22,
  /** Share of the height the cylinder's bottom curve takes. */
  cylinderBottom: 0.09
} as const

/** Rectangles, ellipses and free text. */
export const SHAPE_METRICS = {
  padX: 10,
  padY: 6,
  lineHeight: 1.3,
  defaultFontSize: 13,
  defaultStrokeWidth: 1.5
} as const
