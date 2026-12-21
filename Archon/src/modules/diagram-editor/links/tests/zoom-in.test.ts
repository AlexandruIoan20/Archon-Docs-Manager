import { describe, expect, it } from 'vitest'
import type { DiagramNodeType } from '@/core/types'
import { diagramNodeDataSchema } from '@/core/schemas/diagram.schema'
import type { FlowEdge, FlowNode } from '../../utils/graph-mapping'
import { buildZoomInGraph, zoomInPlan } from '../zoom-in'

const node = (id: string, type: DiagramNodeType, label: string, extra = {}): FlowNode => ({
  id,
  type,
  position: { x: 0, y: 0 },
  width: 220,
  height: 128,
  data: diagramNodeDataSchema.parse({ label, ...extra })
})

const edge = (id: string, source: string, target: string, label?: string): FlowEdge => ({
  id,
  source,
  target,
  ...(label ? { label } : {})
})

describe('C4 zoom in', () => {
  it('goes from a system to its containers, and from a container to its components', () => {
    expect(zoomInPlan(node('N1', 'c4-system', 'Payments'))).toMatchObject({
      type: 'c4-container',
      action: 'Create container diagram',
      title: 'Payments containers',
      starter: 'c4-container'
    })
    expect(zoomInPlan(node('N1', 'c4-container', ''))).toMatchObject({
      type: 'c4-component',
      title: 'Container components'
    })
    expect(zoomInPlan(node('N1', 'c4-person', 'Analyst'))).toBeNull()
    expect(zoomInPlan(node('N1', 'action', 'Isolate'))).toBeNull()
  })

  it('starts the level below with the boundary, one element, and the neighbours wired to it', () => {
    const system = node('S', 'c4-system', 'Payments', { link: 'old' })
    const nodes = [
      system,
      node('P', 'c4-person', 'Customer', { description: 'Pays bills', tags: ['ext'] }),
      node('B', 'c4-system', 'Bank API', { external: true }),
      node('M', 'c4-system', 'Mail', { external: true }),
      node('X', 'c4-system', 'Unrelated'),
      node('F', 'c4-boundary', 'Frame')
    ]
    const edges = [
      edge('E1', 'P', 'S', 'Pays with'),
      edge('E2', 'S', 'B', 'Charges cards via'),
      edge('E3', 'S', 'M'),
      edge('E4', 'M', 'S', 'Bounces'),
      edge('E5', 'X', 'B'),
      edge('E6', 'F', 'S')
    ]
    const plan = zoomInPlan(system)!
    const graph = buildZoomInGraph(system, plan, nodes, edges)

    expect(graph.nodes.map((n) => [n.id, n.type, n.data?.label])).toEqual([
      ['N1', 'c4-boundary', 'Payments'],
      ['N2', 'c4-container', 'New container'],
      ['N3', 'c4-person', 'Customer'],
      ['N4', 'c4-system', 'Mail'],
      ['N5', 'c4-system', 'Bank API']
    ])
    const [boundary, starter, customer, mail, bank] = graph.nodes
    expect(boundary).toMatchObject({ zIndex: -1, data: { subtitle: 'Software System' } })
    // The starter sits inside the boundary; who calls in is left of it, what it calls is right.
    expect(starter.position.x).toBeGreaterThan(boundary.position.x)
    expect(customer.position.x + 220).toBeLessThan(boundary.position.x)
    expect(mail.position.x).toBeLessThan(boundary.position.x)
    expect(bank.position.x).toBeGreaterThan(boundary.position.x + Number(boundary.width))
    expect(customer.data).toMatchObject({ description: 'Pays bills', tags: ['ext'] })
    expect(bank.data).toMatchObject({ external: true })
    expect(bank.data).not.toHaveProperty('link')

    expect(graph.edges).toEqual([
      { id: 'E1', source: 'N3', target: 'N2', label: 'Pays with' },
      { id: 'E2', source: 'N2', target: 'N5', label: 'Charges cards via' },
      { id: 'E3', source: 'N2', target: 'N4', label: null },
      { id: 'E4', source: 'N4', target: 'N2', label: 'Bounces' }
    ])
  })
})
