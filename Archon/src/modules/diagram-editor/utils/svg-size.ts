/**
 * The SVG's natural width in px. Mermaid writes `width="100%"` with a
 * `max-width` of that size, so without it the diagram would shrink to the pane
 * instead of growing with the zoom.
 */
export function naturalSvgWidth(svg: string): number | null {
  const tag = /<svg\b[^>]*>/i.exec(svg)?.[0]
  if (!tag) return null
  const maxWidth = /max-width:\s*([\d.]+)px/i.exec(tag)?.[1]
  const viewBoxWidth = /viewBox="[\d.\-e]+[\s,]+[\d.\-e]+[\s,]+([\d.e]+)/i.exec(tag)?.[1]
  const width = Number(maxWidth ?? viewBoxWidth)
  return Number.isFinite(width) && width > 0 ? width : null
}
