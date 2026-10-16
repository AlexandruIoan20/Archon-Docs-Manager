import { alignBoxes, distributeBoxes, type Moves } from '../utils/align'
import { arrange, arrangeable } from '../utils/auto-layout'
import type { FlowEdge, FlowNode } from '../utils/graph-mapping'
import { boxFor, contentSize, type Size } from '../utils/node-fit'
import { nodeRect, type Rect } from '../utils/node-rect'
import type { MeasureText } from '../utils/text-metrics'
import type { DiagramState, GetState, LayoutEdits, SetState } from './diagram-state'
import { edit } from './graph-edits'

const selectedBoxes = (state: DiagramState): Map<string, Rect> =>
  new Map(state.nodes.filter((node) => node.selected).map((node) => [node.id, nodeRect(node)]))

const moved = (nodes: FlowNode[], moves: Moves): FlowNode[] =>
  nodes.map((node) => {
    const position = moves.get(node.id)
    return position ? { ...node, position } : node
  })

/**
 * The nodes a size command works on, with their text box: the selection when
 * it has at least `min` nodes, else the whole diagram; never the nodes not
 * sized by their text (boundaries, sequence separators).
 */
function sizeTargets(
  state: DiagramState,
  min: number,
  measure: MeasureText
): { node: FlowNode; content: Size }[] {
  const selected = state.nodes.filter((node) => node.selected)
  const scope = selected.length >= min ? selected : state.nodes
  return scope.flatMap((node) => {
    const content = contentSize(node, measure)
    return content ? [{ node, content }] : []
  })
}

/** `nodes` with the new `sizes`, each around its old centre; unchanged sizes stay as they are. */
function resized(
  nodes: FlowNode[],
  sizes: Map<string, Size>
): { nodes: FlowNode[]; count: number } {
  let count = 0
  const next = nodes.map((node) => {
    const size = sizes.get(node.id)
    const box = nodeRect(node)
    if (!size || (size.width === box.width && size.height === box.height)) return node
    count++
    return {
      ...node,
      width: size.width,
      height: size.height,
      measured: { ...size },
      position: {
        x: Math.round(box.x + box.width / 2 - size.width / 2),
        y: Math.round(box.y + box.height / 2 - size.height / 2)
      }
    }
  })
  return { nodes: next, count }
}

/** Align, distribute, arrange and size: each one undo step, nothing when nothing changes. */
export function createLayoutEdits(set: SetState, get: GetState): LayoutEdits {
  const apply = (moves: Moves): number => {
    if (moves.size > 0) {
      const state = get()
      set(edit(state, { nodes: moved(state.nodes, moves) }))
    }
    return moves.size
  }

  const applySizes = (sizes: Map<string, Size>): number => {
    const state = get()
    const { nodes, count } = resized(state.nodes, sizes)
    if (count > 0) set(edit(state, { nodes }))
    return count
  }

  return {
    fitRequest: 0,

    shrinkToFit: (measure) =>
      applySizes(
        new Map(
          sizeTargets(get(), 1, measure).map(({ node, content }) => [
            node.id,
            boxFor(node, content)
          ])
        )
      ),

    shrinkToLargest: (measure) => {
      const targets = sizeTargets(get(), 2, measure)
      // The widest and the tallest text may be in different nodes: both must fit.
      const largest = {
        width: Math.max(0, ...targets.map(({ content }) => content.width)),
        height: Math.max(0, ...targets.map(({ content }) => content.height))
      }
      return applySizes(new Map(targets.map(({ node }) => [node.id, boxFor(node, largest)])))
    },

    alignSelection: (mode) => apply(alignBoxes(selectedBoxes(get()), mode)),

    distributeSelection: (axis) => apply(distributeBoxes(selectedBoxes(get()), axis)),

    arrange: (direction) => {
      const state = get()
      // Two or more selected nodes arrange alone; otherwise the whole diagram does.
      const selected = state.nodes.filter((node) => node.selected)
      const scope = arrangeable(selected.length > 1 ? selected : state.nodes, state.edges)
      if (scope.length < 2) return false
      const { moves, handles } = arrange(scope, state.edges, direction)
      const edges = state.edges.map((edge): FlowEdge => {
        const sides = handles.get(edge.id)
        return sides ? { ...edge, ...sides } : edge
      })
      set({
        ...edit(state, { nodes: moved(state.nodes, moves), edges }),
        fitRequest: state.fitRequest + 1
      })
      return true
    }
  }
}
