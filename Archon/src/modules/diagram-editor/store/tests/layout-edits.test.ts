import type { XYPosition } from '@xyflow/react'
import { describe, expect, it } from 'vitest'
import { diagramFileSchema } from '@/core/schemas/diagram.schema'
import { PHISHING } from '@/test/sample-diagram'
import { fileToGraph, type FlowNode } from '../../utils/graph-mapping'
import { createDiagramStore, type DiagramStoreApi } from '../diagram.store'

const make = (): DiagramStoreApi => createDiagramStore(fileToGraph(PHISHING), PHISHING)
const position = (store: DiagramStoreApi, id: string): XYPosition =>
  store.getState().nodes.find((n) => n.id === id)!.position

describe('layout edits', () => {
  it('aligns the selection as one undo step', () => {
    const store = make()
    store.getState().addNode('action', { x: 400, y: 400 })
    store.getState().selectNodes(['N1', 'N3'])
    expect(store.getState().alignSelection('top')).toBe(1)
    expect(position(store, 'N3').y).toBe(0)
    store.getState().undo()
    expect(position(store, 'N3').y).not.toBe(0)
  })

  it('arranges the diagram, turns its edges and asks for a fit', () => {
    const store = make()
    const before = store.getState().fitRequest
    expect(store.getState().arrange('LR')).toBe(true)
    expect(store.getState().fitRequest).toBe(before + 1)
    expect(position(store, 'N2').x).toBeGreaterThan(position(store, 'N1').x)
    expect(store.getState().edges.find((e) => e.id === 'E1')).toMatchObject({
      sourceHandle: 'right',
      targetHandle: 'left'
    })
  })

  it('snaps a drag and shows guides until it ends', () => {
    const store = make()
    // N2 is 176 wide at x 0; dragged 4px off, it snaps back under N1.
    store
      .getState()
      .onNodesChange([{ type: 'position', id: 'N2', position: { x: 4, y: 300 }, dragging: true }])
    expect(position(store, 'N2')).toEqual({ x: 0, y: 300 })
    expect(store.getState().guides?.align.length).toBeGreaterThan(0)
    store.getState().onNodesChange([{ type: 'position', id: 'N2', dragging: false }])
    expect(store.getState().guides).toBeNull()
  })

  describe('sizing to the text', () => {
    // 7px a character: N1 „Alert” is short, N2 „Contain the compromised host” is long.
    const measure = (text: string): number => text.length * 7
    const SIZED = diagramFileSchema.parse({
      ...PHISHING,
      data: {
        ...PHISHING.data,
        nodes: [
          PHISHING.data.nodes[0],
          {
            ...PHISHING.data.nodes[1],
            data: { label: 'Contain the compromised host' }
          },
          {
            id: 'N3',
            type: 'c4-boundary',
            position: { x: -40, y: -40 },
            width: 520,
            height: 320,
            data: { label: 'SOAR' }
          }
        ]
      }
    })
    const sized = (): DiagramStoreApi => createDiagramStore(fileToGraph(SIZED), SIZED)
    const nodeOf = (store: DiagramStoreApi, id: string): FlowNode =>
      store.getState().nodes.find((n) => n.id === id)!
    const centre = (n: FlowNode): XYPosition => ({
      x: n.position.x + n.width! / 2,
      y: n.position.y + n.height! / 2
    })

    it('fits every node to its own text, around its centre, as one undo step', () => {
      const store = sized()
      const before = centre(nodeOf(store, 'N2'))
      expect(store.getState().shrinkToFit(measure)).toBe(2)
      const long = nodeOf(store, 'N2')
      // Two lines, „Contain the compromised” (23 chars · 7 = 161) over „host”, plus
      // 12 + 28 + 10 + 12 of chrome and 3 of outline; 2 · 16.9 tall, 8 + 8 of padding.
      expect(long).toMatchObject({ width: 226, height: 53 })
      // Positions stay on whole pixels: the centre moves by half a pixel at most.
      expect(Math.abs(centre(long).x - before.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(centre(long).y - before.y)).toBeLessThanOrEqual(0.5)
      // „Alert”: 35 of text and the same 65 of chrome and outline.
      expect(nodeOf(store, 'N1').width).toBe(100)
      // The boundary frames others: its size is the user's.
      expect(nodeOf(store, 'N3')).toMatchObject({ width: 520, height: 320 })

      expect(store.getState().history.past).toHaveLength(1)
      store.getState().undo()
      expect(nodeOf(store, 'N2')).toMatchObject({ width: 176, height: 64 })
    })

    it('fits only the selection when there is one', () => {
      const store = sized()
      store.getState().selectNodes(['N1'])
      expect(store.getState().shrinkToFit(measure)).toBe(1)
      expect(nodeOf(store, 'N2').width).toBe(176)
    })

    it('gives every node the size of the largest text', () => {
      const store = sized()
      expect(store.getState().shrinkToLargest(measure)).toBe(2)
      expect(nodeOf(store, 'N1')).toMatchObject({ width: 226, height: 53 })
      expect(nodeOf(store, 'N2')).toMatchObject({ width: 226, height: 53 })
      expect(store.getState().history.past).toHaveLength(1)
    })

    it('needs two selected nodes to size the selection alone, and changes nothing twice', () => {
      const store = sized()
      store.getState().selectNodes(['N1'])
      // One node selected: the whole diagram is sized.
      expect(store.getState().shrinkToLargest(measure)).toBe(2)
      expect(store.getState().shrinkToLargest(measure)).toBe(0)
      expect(store.getState().history.past).toHaveLength(1)
    })
  })
})
