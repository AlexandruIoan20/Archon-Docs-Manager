import { describe, expect, it } from 'vitest'
import type { DiagramNodeType } from '@/core/types'
import { diagramNodeDataSchema } from '@/core/schemas/diagram.schema'
import { NODE_KINDS } from '../../constants/node-kinds'
import type { FlowNode, FlowNodeData } from '../graph-mapping'
import { boxFor, contentSize, FIT_PADDING, type Size } from '../node-fit'

// 7px a character, whatever the font: easy to check by hand.
const measure = (text: string): number => text.length * 7

const node = (type: DiagramNodeType, data: Partial<FlowNodeData> = {}): FlowNode => ({
  id: 'N1',
  type,
  position: { x: 0, y: 0 },
  data: diagramNodeDataSchema.parse(data)
})

const fit = (n: FlowNode): Size => boxFor(n, contentSize(n, measure)!)

describe('fitting nodes to their text', () => {
  it('widens a SOAR node for its title, by icon, gap and padding', () => {
    const action = node('action', { label: 'Isolate the endpoint' }) // 20 chars
    expect(contentSize(action, measure)).toEqual({ width: 140, height: 13 * 1.3 })
    expect(fit(action)).toEqual({
      width: Math.ceil(12 * 2 + 28 + 10 + 140 + 3),
      height: Math.ceil(28 + 2 * FIT_PADDING.y + 3)
    })
  })

  it('breaks a long title after 24 characters instead of widening further', () => {
    // 'Isolate the compromised' (23 chars) over 'endpoint'.
    const action = node('action', { label: 'Isolate the compromised endpoint' })
    expect(contentSize(action, measure)).toEqual({ width: 23 * 7, height: 2 * 13 * 1.3 })
  })

  it('lets the subtitle set the width when it is the longer line', () => {
    const action = node('action', { label: 'Scan', subtitle: 'VirusTotal · CrowdStrike' })
    expect(contentSize(action, measure)?.width).toBe(24 * 7)
  })

  it('keeps a short text at the smallest size of its kind', () => {
    // The icon keeps it 28px tall, plus padding and outline.
    expect(fit(node('action', { label: 'Go' }))).toEqual({
      width: NODE_KINDS.action.minSize.width,
      height: Math.ceil(28 + 2 * FIT_PADDING.y + 3)
    })
    expect(fit(node('shape-rect'))).toEqual(NODE_KINDS['shape-rect'].minSize)
  })

  it('makes the diamond about twice the text box', () => {
    // 'Is the sender' (13 chars) over 'known?': the diamond breaks after 16.
    const decision = node('decision', { label: 'Is the sender known?' })
    const content = contentSize(decision, measure)!
    const box = fit(decision)
    expect(content.width).toBe(91)
    expect(box.width).toBe(2 * 91 + 2 * 16)
    expect(box.height).toBe(Math.ceil(2 * content.height + 2 * FIT_PADDING.y))
  })

  it('breaks a C4 description after 34 characters, over more lines', () => {
    const description = 'Receives alerts from every sensor and opens a case for each one'
    const short = contentSize(node('c4-container', { label: 'Engine' }), measure)!
    const long = contentSize(node('c4-container', { label: 'Engine', description }), measure)!
    // 'Receives alerts from every sensor' (33 chars) over 'and opens a case for each one'.
    expect(long.width).toBe(33 * 7)
    expect(long.height).toBeCloseTo(short.height + 2 + 4 + 2 * 11 * 1.35)
  })

  it('adds the head above a person and the rims around a database', () => {
    // A description long enough to lift every kind above its smallest size.
    const data = { label: 'Analyst', description: 'Works the alert queue '.repeat(6) }
    const system = fit(node('c4-system', data))
    expect(fit(node('c4-person', data)).height).toBeCloseTo(system.height + 44 + 16 - 10, -1)
    expect(fit(node('c4-database', data)).height).toBeGreaterThan(system.height)
  })

  it('draws the ellipse through the corners of the text box', () => {
    const rect = fit(node('shape-rect', { label: 'A long enough label', strokeWidth: 1 }))
    const ellipse = fit(node('shape-ellipse', { label: 'A long enough label', strokeWidth: 1 }))
    expect(ellipse.width).toBe(Math.ceil((rect.width - 2) * Math.SQRT2 + 2))
  })

  it('counts text lines and the font size of a shape', () => {
    const one = contentSize(node('text', { label: 'Note', fontSize: 20 }), measure)!
    const two = contentSize(node('text', { label: 'Note\nmore', fontSize: 20 }), measure)!
    expect(two.height).toBeCloseTo(2 * one.height)
  })

  it('leaves boundaries and sequence separators alone', () => {
    expect(contentSize(node('c4-boundary', { label: 'SOAR' }), measure)).toBeNull()
    expect(contentSize(node('seq-sync'), measure)).toBeNull()
    expect(contentSize(node('seq-section', { label: 'Detection' }), measure)).toBeNull()
  })
})
