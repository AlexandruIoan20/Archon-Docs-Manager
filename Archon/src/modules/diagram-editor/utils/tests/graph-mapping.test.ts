import { describe, expect, it } from 'vitest'
import type { ArchonDiagram } from '@/core/types'
import { NODE_KINDS } from '../../constants/node-kinds'
import { diagramFileSchema } from '@/core/schemas/diagram.schema'
import { PHISHING, SEQUENCE } from '@/test/sample-diagram'
import { fileToGraph, graphToFile, isDefaultViewport } from '../graph-mapping'
import { stepZoom } from '../zoom'

/** `diagram` with each node given its kind's size where it has none. */
const withDefaultSizes = (diagram: ArchonDiagram): ArchonDiagram => ({
  ...diagram,
  data: {
    ...diagram.data,
    nodes: diagram.data.nodes.map((node) => ({
      ...NODE_KINDS[node.type].size,
      ...node
    }))
  }
})

describe('graph mapping', () => {
  it('round-trips a file without losing anything, sizing nodes saved without a size', () => {
    const file = graphToFile(fileToGraph(PHISHING))
    expect(file).toEqual(withDefaultSizes(PHISHING))
    expect(file.data.nodes[1]).toMatchObject({
      width: 176,
      height: 64,
      futureField: { keep: true }
    })
    // Once sized, a file goes through unchanged.
    expect(graphToFile(fileToGraph(file))).toEqual(file)
  })

  it('keeps a size of its own', () => {
    const graph = fileToGraph(PHISHING)
    graph.nodes[0] = { ...graph.nodes[0]!, width: 300, height: 90 }
    const file = graphToFile(graph)
    expect(file.data.nodes[0]).toMatchObject({ width: 300, height: 90 })
    expect(fileToGraph(file).nodes[0]).toMatchObject({ width: 300, height: 90 })
  })

  it('round-trips sequence separators with their size', () => {
    const file = graphToFile(fileToGraph(SEQUENCE))
    expect(file).toEqual(withDefaultSizes(SEQUENCE))
    expect(file.data.nodes[2]).toMatchObject({ type: 'seq-sync', width: 420, height: 20 })
    expect(file.data.nodes[3]).toMatchObject({ type: 'seq-section', width: 24, height: 480 })
  })

  it('maps edge labels to React Flow and back', () => {
    const { edges } = fileToGraph(PHISHING)
    expect(edges[0]).toMatchObject({ id: 'E1', label: 'yes' })
    expect(edges[1]).not.toHaveProperty('label')
  })

  it('defaults edges to right → left and keeps other sides in the file', () => {
    const graph = fileToGraph(PHISHING)
    expect(graph.edges[0]).toMatchObject({ sourceHandle: 'right', targetHandle: 'left' })
    graph.edges[0] = { ...graph.edges[0]!, sourceHandle: 'bottom', targetHandle: 'top' }
    const file = graphToFile(graph)
    expect(file.data.edges[0]).toMatchObject({ sourceHandle: 'bottom', targetHandle: 'top' })
    expect(file.data.edges[1]).not.toHaveProperty('sourceHandle')
    expect(file.data.edges[1]).not.toHaveProperty('targetHandle')
  })

  it('leaves React Flow runtime state out of the file', () => {
    const graph = fileToGraph(PHISHING)
    const [first, ...rest] = graph.nodes
    graph.nodes = [
      { ...first!, selected: true, dragging: true, measured: { width: 176, height: 64 } },
      ...rest
    ]
    graph.edges = graph.edges.map((edge) => ({ ...edge, selected: true }))
    const file = graphToFile(graph)
    expect(file.data.nodes[0]).not.toHaveProperty('selected')
    expect(file.data.nodes[0]).not.toHaveProperty('measured')
    expect(file.data.edges[0]).not.toHaveProperty('selected')
    expect(diagramFileSchema.parse(file)).toEqual(withDefaultSizes(PHISHING))
  })

  it('knows an untouched viewport', () => {
    expect(isDefaultViewport({ x: 0, y: 0, zoom: 1 })).toBe(true)
    expect(isDefaultViewport({ x: 0, y: 0, zoom: 0.87 })).toBe(false)
  })
})

describe('stepZoom', () => {
  it('moves in 10% steps within 30%–200%', () => {
    expect(stepZoom(1, 1)).toBe(1.1)
    expect(stepZoom(1, -1)).toBe(0.9)
    expect(stepZoom(0.87, 1)).toBe(0.9)
    expect(stepZoom(0.87, -1)).toBe(0.8)
    expect(stepZoom(0.3, -1)).toBe(0.3)
    expect(stepZoom(2, 1)).toBe(2)
    expect(stepZoom(1.95, 1)).toBe(2)
  })
})
