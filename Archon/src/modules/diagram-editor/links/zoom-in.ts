import type {
  C4DiagramType,
  DiagramEdgeInput,
  DiagramNodeInput,
  DiagramNodeType
} from '@/core/types'
import { isSequenceSeparator, NODE_KINDS } from '../constants/node-kinds'
import type { FlowEdge, FlowNode } from '../utils/graph-mapping'

/** The C4 level below a system or a container (c4model.com: zoom in, level by level). */
export interface ZoomInPlan {
  type: Extract<C4DiagramType, 'c4-container' | 'c4-component'>
  /** The menu item and button: „Create container diagram”. */
  action: string
  /** The new diagram's title, also its file name. */
  title: string
  /** What the boundary frames, shown as its type line. */
  bounds: string
  /** The element the new diagram starts with, inside the boundary. */
  starter: Extract<DiagramNodeType, 'c4-container' | 'c4-component'>
}

export function zoomInPlan(node: FlowNode): ZoomInPlan | null {
  const name = node.data.label.trim() || NODE_KINDS[node.type ?? 'element'].label
  switch (node.type) {
    case 'c4-system':
      return {
        type: 'c4-container',
        action: 'Create container diagram',
        title: `${name} containers`,
        bounds: 'Software System',
        starter: 'c4-container'
      }
    case 'c4-container':
      return {
        type: 'c4-component',
        action: 'Create component diagram',
        title: `${name} components`,
        bounds: 'Container',
        starter: 'c4-component'
      }
    default:
      return null
  }
}

const BOUNDARY = { x: 420, y: 120, width: 560, height: 360 }
const STARTER_SIZE = NODE_KINDS['c4-container'].size
/** Between the boundary and the elements beside it, and between those elements. */
const SIDE_GAP = 140
const STACK_GAP = 48

type Side = 'left' | 'right'

interface Neighbour {
  node: FlowNode
  side: Side
}

const sizeOf = (node: FlowNode): { width: number; height: number } => {
  const { size } = NODE_KINDS[node.type ?? 'element']
  return { width: node.width ?? size.width, height: node.height ?? size.height }
}

/** The elements joined to `parent`: what points at it goes left, what it points at goes right. */
function neighboursOf(
  parent: FlowNode,
  nodes: readonly FlowNode[],
  edges: readonly FlowEdge[]
): Neighbour[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const found = new Map<string, Neighbour>()
  for (const edge of edges) {
    const incoming = edge.target === parent.id
    if (!incoming && edge.source !== parent.id) continue
    const other = byId.get(incoming ? edge.source : edge.target)
    if (!other || other.id === parent.id || isSequenceSeparator(other.type)) continue
    if (other.type === 'c4-boundary') continue
    const side: Side = incoming ? 'left' : 'right'
    const seen = found.get(other.id)
    if (!seen) found.set(other.id, { node: other, side })
    else if (seen.side !== side) seen.side = 'left'
  }
  return [...found.values()]
}

/** A column of nodes beside the boundary, centred on it. */
function column(
  items: readonly Neighbour[],
  side: Side
): { item: Neighbour; x: number; y: number }[] {
  const sizes = items.map((item) => sizeOf(item.node))
  const total = sizes.reduce((sum, size) => sum + size.height, 0) + STACK_GAP * (items.length - 1)
  let y = BOUNDARY.y + BOUNDARY.height / 2 - total / 2
  return items.map((item, i) => {
    const { width, height } = sizes[i]
    const x =
      side === 'left' ? BOUNDARY.x - SIDE_GAP - width : BOUNDARY.x + BOUNDARY.width + SIDE_GAP
    const placed = { item, x: Math.round(x), y: Math.round(y) }
    y += height + STACK_GAP
    return placed
  })
}

/**
 * The first graph of the level below `parent`: its boundary (N1), one element
 * inside (N2), and the people and systems around `parent`, copied with their
 * relationships, now pointing at N2. The user splits N2 into the real parts.
 */
export function buildZoomInGraph(
  parent: FlowNode,
  plan: ZoomInPlan,
  nodes: readonly FlowNode[],
  edges: readonly FlowEdge[]
): { nodes: DiagramNodeInput[]; edges: DiagramEdgeInput[] } {
  const starterKind = NODE_KINDS[plan.starter]
  const graphNodes: DiagramNodeInput[] = [
    {
      id: 'N1',
      type: 'c4-boundary',
      position: { x: BOUNDARY.x, y: BOUNDARY.y },
      width: BOUNDARY.width,
      height: BOUNDARY.height,
      zIndex: -1,
      data: { label: parent.data.label || starterKind.label, subtitle: plan.bounds }
    },
    {
      id: 'N2',
      type: plan.starter,
      position: {
        x: BOUNDARY.x + (BOUNDARY.width - STARTER_SIZE.width) / 2,
        y: BOUNDARY.y + (BOUNDARY.height - STARTER_SIZE.height) / 2 - 16
      },
      width: STARTER_SIZE.width,
      height: STARTER_SIZE.height,
      data: { label: `New ${starterKind.label.toLowerCase()}`, description: '' }
    }
  ]

  const neighbours = neighboursOf(parent, nodes, edges)
  const ids = new Map<string, string>()
  for (const side of ['left', 'right'] as const) {
    for (const { item, x, y } of column(
      neighbours.filter((n) => n.side === side),
      side
    )) {
      const id = `N${graphNodes.length + 1}`
      ids.set(item.node.id, id)
      const { label, subtitle, description, color, icon, tags, external } = item.node.data
      graphNodes.push({
        id,
        type: item.node.type,
        position: { x, y },
        ...sizeOf(item.node),
        data: { label, subtitle, description, color, icon, tags: [...tags], external }
      })
    }
  }

  const graphEdges = edges.flatMap((edge): DiagramEdgeInput[] => {
    const incoming = edge.target === parent.id
    const other = ids.get(incoming ? edge.source : edge.target)
    if (!other || (!incoming && edge.source !== parent.id)) return []
    const label = typeof edge.label === 'string' ? edge.label : null
    return [{ id: '', source: incoming ? other : 'N2', target: incoming ? 'N2' : other, label }]
  })
  return {
    nodes: graphNodes,
    edges: graphEdges.map((edge, i) => ({ ...edge, id: `E${i + 1}` }))
  }
}
