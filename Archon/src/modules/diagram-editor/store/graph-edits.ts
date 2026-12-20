import type { DiagramNodeType } from '@/core/types'
import { NODE_KINDS } from '../constants/node-kinds'
import type { FlowEdge, FlowNode } from '../utils/graph-mapping'
import { facingHandles } from '../utils/edge-handles'
import { nodeRect } from '../utils/node-rect'
import { createEdge, createNode, isFreeForm } from '../utils/node-factory'
import type { DiagramState, GetState, GraphEdits, GraphSnapshot, SetState } from './diagram-state'
import { createHistory } from './history'

export const HISTORY_LIMIT = 30
export const history = createHistory<GraphSnapshot>(HISTORY_LIMIT)

const snap = ({ nodes, edges }: DiagramState): GraphSnapshot => ({ nodes, edges })

const deselected = <T extends { selected?: boolean }>(items: T[]): T[] =>
  items.map((item) => (item.selected ? { ...item, selected: false } : item))

/**
 * `node` as `type`. Same outline: it keeps its size. Another outline (a
 * rectangle turning into a diamond): the new kind's default size, same centre.
 */
function retyped(node: FlowNode, type: DiagramNodeType): FlowNode {
  const before = NODE_KINDS[node.type ?? 'element'] ?? NODE_KINDS.element
  const after = NODE_KINDS[type]
  if (before.shape === after.shape) return { ...node, type }
  const box = nodeRect(node)
  const { width, height } = after.size
  return {
    ...node,
    type,
    width,
    height,
    position: {
      x: Math.round(box.x + box.width / 2 - width / 2),
      y: Math.round(box.y + box.height / 2 - height / 2)
    }
  }
}

/** An edit: records the undo step, applies `next` and counts a revision. */
export function edit(state: DiagramState, next: Partial<DiagramState>): Partial<DiagramState> {
  return {
    ...next,
    history: history.snapshot(state.history, snap(state)),
    revision: state.revision + 1
  }
}

function restore(state: DiagramState, snapshot: GraphSnapshot): Partial<DiagramState> {
  return {
    nodes: deselected(snapshot.nodes),
    edges: deselected(snapshot.edges),
    selection: { nodes: [], edges: [] },
    connectFrom: null,
    revision: state.revision + 1
  }
}

function without(state: DiagramState, nodeIds: Set<string>, edgeIds: Set<string>): GraphSnapshot {
  const nodes = state.nodes.filter((node) => !nodeIds.has(node.id))
  const edges = state.edges.filter(
    (edge) => !edgeIds.has(edge.id) && !nodeIds.has(edge.source) && !nodeIds.has(edge.target)
  )
  return { nodes, edges }
}

/** Adding, deleting, connecting, styling and undo/redo, each one undoable. */
export function createGraphEdits(set: SetState, get: GetState): GraphEdits {
  return {
    history: history.empty(),

    addNode: (type, center) => {
      const state = get()
      const node = createNode(type, center, state.nodes, state.styleDefaults)
      set(
        edit(state, {
          nodes: [...deselected(state.nodes), node],
          edges: deselected(state.edges),
          selection: { nodes: [node.id], edges: [] }
        })
      )
      return node.id
    },

    insertElements: (nodes, edges) => {
      if (nodes.length === 0) return
      const state = get()
      set(
        edit(state, {
          nodes: [...deselected(state.nodes), ...nodes],
          edges: [...deselected(state.edges), ...edges],
          selection: { nodes: nodes.map((n) => n.id), edges: [] }
        })
      )
    },

    changeNodeType: (id, type) => {
      const state = get()
      const node = state.nodes.find((n) => n.id === id)
      if (!node || node.type === type) return
      set(edit(state, { nodes: state.nodes.map((n) => (n.id === id ? retyped(n, type) : n)) }))
    },

    deleteSelection: () => {
      const state = get()
      const nodeIds = new Set(state.nodes.filter((n) => n.selected).map((n) => n.id))
      const edgeIds = new Set(state.edges.filter((e) => e.selected).map((e) => e.id))
      if (nodeIds.size === 0 && edgeIds.size === 0) return { nodes: 0, edges: 0 }
      const next = without(state, nodeIds, edgeIds)
      set(edit(state, { ...next, selection: { nodes: [], edges: [] } }))
      return { nodes: nodeIds.size, edges: state.edges.length - next.edges.length }
    },

    removeNodes: (ids) => {
      const state = get()
      const gone = new Set(ids.filter((id) => state.nodes.some((node) => node.id === id)))
      if (gone.size === 0) return
      const next = without(state, gone, new Set())
      set(
        edit(state, {
          ...next,
          selection: {
            nodes: state.selection.nodes.filter((id) => !gone.has(id)),
            edges: state.selection.edges.filter((id) => next.edges.some((e) => e.id === id))
          }
        })
      )
    },

    connect: (source, target, handles) => {
      const state = get()
      const from = state.nodes.find((node) => node.id === source)
      const to = state.nodes.find((node) => node.id === target)
      const sides = handles ?? (from && to ? facingHandles(from, to) : undefined)
      const edge = createEdge(source, target, state.edges, sides)
      if (!edge) return null
      set(edit(state, { edges: [...state.edges, edge] }))
      return edge.id
    },

    updateNodeData: (id, patch, { commit = false } = {}) => {
      const state = get()
      const nodes = state.nodes.map((node) =>
        node.id === id ? { ...node, data: { ...node.data, ...patch } } : node
      )
      set(commit ? edit(state, { nodes }) : { nodes, revision: state.revision + 1 })
    },

    updateNodesData: (ids, patch) => {
      const state = get()
      const targets = new Set(ids)
      if (!state.nodes.some((node) => targets.has(node.id))) return
      set(
        edit(state, {
          nodes: state.nodes.map((node) =>
            targets.has(node.id) ? { ...node, data: { ...node.data, ...patch } } : node
          )
        })
      )
    },

    setEdgeLabel: (id, label, { commit = false } = {}) => {
      const state = get()
      const edges = state.edges.map((edge): FlowEdge => {
        if (edge.id !== id) return edge
        if (label !== '') return { ...edge, label }
        const rest = { ...edge }
        delete rest.label
        return rest
      })
      set(commit ? edit(state, { edges }) : { edges, revision: state.revision + 1 })
    },

    applyStyle: (patch) => {
      const state = get()
      const styled = (node: FlowNode): boolean => Boolean(node.selected) && isFreeForm(node.type)
      const hasNodes = state.nodes.some(styled)
      const hasEdges = state.edges.some((edge) => edge.selected)
      if (!hasNodes && !hasEdges) {
        set({ styleDefaults: { ...state.styleDefaults, ...patch } })
        return
      }
      // Edges only take a stroke color and weight.
      const edgePatch: Partial<Pick<typeof patch, 'stroke' | 'strokeWidth'>> = {}
      if (patch.stroke !== undefined) edgePatch.stroke = patch.stroke
      if (patch.strokeWidth !== undefined) edgePatch.strokeWidth = patch.strokeWidth
      set(
        edit(state, {
          nodes: state.nodes.map((node) =>
            styled(node) ? { ...node, data: { ...node.data, ...patch } } : node
          ),
          edges: state.edges.map((edge): FlowEdge =>
            edge.selected ? { ...edge, data: { ...edge.data, ...edgePatch } } : edge
          )
        })
      )
    },

    undo: () => {
      const state = get()
      const step = history.undo(state.history, snap(state))
      if (!step) return false
      set({ ...restore(state, step.state), history: step.history })
      return true
    },

    redo: () => {
      const state = get()
      const step = history.redo(state.history, snap(state))
      if (!step) return false
      set({ ...restore(state, step.state), history: step.history })
      return true
    }
  }
}
