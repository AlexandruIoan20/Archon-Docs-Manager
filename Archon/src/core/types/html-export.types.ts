import type { ArchonDiagram } from './diagram.types'
import type { ArchonDocument } from './document.types'

/** Where a node sits in its exported SVG, so the viewer can make it clickable. */
export interface NodeHotspot {
  id: string
  x: number
  y: number
  width: number
  height: number
}

/** A diagram drawn for the workspace viewer (plan 24). */
export interface RenderedDiagram {
  /** A standalone SVG document, or `null` for a diagram with nothing in it. */
  svg: string | null
  width: number
  height: number
  /** Canvas diagrams only (Mermaid nodes carry no data of their own). */
  hotspots: NodeHotspot[]
}

/**
 * What the HTML export borrows from the editors. `App.tsx` provides it, so the
 * export module never imports an editor module.
 */
export interface HtmlExportRenderers {
  diagram: (file: ArchonDiagram) => Promise<RenderedDiagram>
  /** The document body as HTML, with only safe links left. */
  document: (file: ArchonDocument) => string
  /** The typography of that HTML, scoped to `.doc-prose`; built from the theme tokens. */
  documentCss: string
}
