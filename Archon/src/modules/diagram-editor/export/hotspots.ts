import { getNodesBounds } from '@xyflow/react'
import type { NodeHotspot } from '@/core/types'
import { NODE_KINDS } from '../constants/node-kinds'
import type { FlowNode } from '../utils/graph-mapping'
import { EXPORT_PADDING } from './export-canvas'

/** What the node is drawn at: measured, else its own size, else its kind's default. */
function nodeSize(node: FlowNode): { width: number; height: number } {
  const fallback = (NODE_KINDS[node.type ?? 'element'] ?? NODE_KINDS.element).size
  return {
    width: node.measured?.width ?? node.width ?? fallback.width,
    height: node.measured?.height ?? node.height ?? fallback.height
  }
}

/**
 * Each node's box in the exported SVG, which `exportFrame` frames on the
 * nodes' bounds plus the padding. Section separators span the diagram and
 * carry no meaning of their own, so they stay out.
 *
 * Largest first: the viewer stacks them in order, so a C4 boundary lies under
 * the nodes inside it and a click on one of those reaches the node.
 */
export function hotspotsFor(nodes: readonly FlowNode[]): NodeHotspot[] {
  if (nodes.length === 0) return []
  const bounds = getNodesBounds([...nodes])
  return nodes
    .filter((node) => node.type !== 'seq-section')
    .map((node) => ({
      id: node.id,
      x: node.position.x - bounds.x + EXPORT_PADDING,
      y: node.position.y - bounds.y + EXPORT_PADDING,
      ...nodeSize(node)
    }))
    .sort((a, b) => b.width * b.height - a.width * a.height)
}
