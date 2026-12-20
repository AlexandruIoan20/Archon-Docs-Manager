import type { Edge, Node, Viewport } from '@xyflow/react'
import type { DiagramEdge, DiagramNode, DiagramNodeType, ArchonDiagram } from '@/core/types'
import { NODE_KINDS } from '../constants/node-kinds'
import { DEFAULT_SOURCE_HANDLE, DEFAULT_TARGET_HANDLE } from './edge-handles'

export type FlowNodeData = DiagramNode['data']
export type FlowNode = Node<FlowNodeData, DiagramNodeType>
export type FlowEdge = Edge

/** Everything in the file except the graph itself (title, type, style, tags…). */
export type DiagramMeta = Omit<ArchonDiagram, 'data'>

export interface DiagramGraph {
  meta: DiagramMeta
  nodes: FlowNode[]
  edges: FlowEdge[]
  viewport: Viewport
}

/** The React Flow edge type of SOAR edges; implied in the file, so never written. */
export const SOAR_EDGE_TYPE = 'soar'

/** State React Flow adds while editing; it never goes into the file. */
const NODE_RUNTIME_KEYS = ['selected', 'dragging', 'measured', 'resizing'] as const
const EDGE_RUNTIME_KEYS = ['selected'] as const

function without<T extends object>(item: T, keys: readonly string[]): T {
  const copy = { ...item } as Record<string, unknown>
  for (const key of keys) delete copy[key]
  return copy as T
}

/** A viewport never moved: the diagram opens with `fitView` instead. */
export function isDefaultViewport({ x, y, zoom }: Viewport): boolean {
  return x === 0 && y === 0 && zoom === 1
}

const isSize = (value: unknown): value is number => typeof value === 'number' && value > 0

/**
 * Every node has a size of its own; a node from an older file, saved before
 * nodes were resizable, takes its kind's default (what it was drawn at).
 */
function sized(node: FlowNode): FlowNode {
  if (isSize(node.width) && isSize(node.height)) return node
  const { size } = NODE_KINDS[node.type ?? 'element'] ?? NODE_KINDS.element
  return {
    ...node,
    width: isSize(node.width) ? node.width : size.width,
    height: isSize(node.height) ? node.height : size.height
  }
}

/** `.ardiag` (defaults already applied by the schema) → React Flow state. */
export function fileToGraph(diagram: ArchonDiagram): DiagramGraph {
  const { data, ...meta } = diagram
  return {
    meta,
    // The file keeps React Flow's node shape; extra fields from newer versions stay.
    nodes: data.nodes.map((node) => sized({ ...node } as FlowNode)),
    edges: data.edges.map(({ label, ...edge }) => ({
      ...edge,
      type: typeof edge.type === 'string' ? edge.type : SOAR_EDGE_TYPE,
      sourceHandle:
        typeof edge.sourceHandle === 'string' ? edge.sourceHandle : DEFAULT_SOURCE_HANDLE,
      targetHandle:
        typeof edge.targetHandle === 'string' ? edge.targetHandle : DEFAULT_TARGET_HANDLE,
      ...(label === null ? {} : { label })
    })),
    viewport: { ...data.viewport }
  }
}

/** React Flow state → `.ardiag`, without runtime-only fields. */
export function graphToFile({ meta, nodes, edges, viewport }: DiagramGraph): ArchonDiagram {
  return {
    ...meta,
    data: {
      nodes: nodes.map((node) => without(node, NODE_RUNTIME_KEYS) as unknown as DiagramNode),
      edges: edges.map((edge) => {
        const { label, ...rest } = without(edge, EDGE_RUNTIME_KEYS)
        if (rest.type === SOAR_EDGE_TYPE) delete rest.type
        // Right → left is implied, so older files stay as they were.
        if (rest.sourceHandle == null || rest.sourceHandle === DEFAULT_SOURCE_HANDLE)
          delete rest.sourceHandle
        if (rest.targetHandle == null || rest.targetHandle === DEFAULT_TARGET_HANDLE)
          delete rest.targetHandle
        return { ...rest, label: typeof label === 'string' ? label : null } as DiagramEdge
      }),
      viewport: { x: viewport.x, y: viewport.y, zoom: viewport.zoom }
    }
  }
}

/** The graph with exactly `nodeIds` selected (a new diagram opens with N1 selected). */
export function withSelectedNodes(graph: DiagramGraph, nodeIds: readonly string[]): DiagramGraph {
  const ids = new Set(nodeIds)
  return {
    ...graph,
    nodes: graph.nodes.map((node) => ({ ...node, selected: ids.has(node.id) })),
    edges: graph.edges.map((edge) => ({ ...edge, selected: false }))
  }
}
