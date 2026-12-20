import type { ArchonDiagram, RenderedDiagram } from '@/core/types'
import { mermaidToSvg } from './export-mermaid'
import { enqueueRender } from './render-queue'

const EMPTY: RenderedDiagram = { svg: null, width: 0, height: 0, hotspots: [] }

/**
 * A diagram file drawn for the workspace viewer (plan 24), whether or not it
 * is open in a tab: Mermaid from its source, a canvas through the off-screen
 * `ExportRenderHost`. Nothing on screen moves.
 */
export async function renderDiagramForExport(file: ArchonDiagram): Promise<RenderedDiagram> {
  if (file.engine === 'mermaid') {
    const source = file.mermaidSource?.trim() ?? ''
    if (!source) return EMPTY
    const { svg, width, height } = await mermaidToSvg(source)
    return { svg, width, height, hotspots: [] }
  }
  if (file.data.nodes.length === 0) return EMPTY
  return enqueueRender(file)
}
