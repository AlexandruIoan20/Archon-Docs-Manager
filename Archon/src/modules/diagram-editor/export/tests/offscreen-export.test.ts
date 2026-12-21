import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ArchonDiagram } from '@/core/types'
import { EXPORT_PADDING } from '../export-canvas'
import { hotspotsFor } from '../hotspots'
import {
  RENDER_TIMEOUT_MS,
  attachRenderHost,
  currentRender,
  enqueueRender,
  finishRender
} from '../render-queue'
import { withInlineSvgStyles } from '../svg-styles'
import type { FlowNode } from '../../utils/graph-mapping'

const node = (id: string, x: number, y: number, w: number, h: number, type = 'action'): FlowNode =>
  ({ id, type, position: { x, y }, width: w, height: h, data: {} }) as unknown as FlowNode

const file = (title: string): ArchonDiagram => ({ title }) as unknown as ArchonDiagram
const drawn = { svg: '<svg/>', width: 1, height: 1, hotspots: [] }

describe('hotspotsFor', () => {
  it('places each node in the frame of the exported SVG', () => {
    const spots = hotspotsFor([node('A', 100, -40, 176, 64), node('B', 400, 60, 100, 100)])
    expect(spots).toContainEqual({
      id: 'A',
      x: EXPORT_PADDING,
      y: EXPORT_PADDING,
      width: 176,
      height: 64
    })
    expect(spots).toContainEqual({
      id: 'B',
      x: 300 + EXPORT_PADDING,
      y: 100 + EXPORT_PADDING,
      width: 100,
      height: 100
    })
  })

  it('stacks the largest first, so a boundary lies under its nodes', () => {
    const spots = hotspotsFor([
      node('in', 20, 20, 100, 50),
      node('box', 0, 0, 500, 300, 'c4-boundary')
    ])
    expect(spots.map((s) => s.id)).toEqual(['box', 'in'])
  })

  it('prefers the measured size and leaves section separators out', () => {
    const measured = { ...node('A', 0, 0, 176, 64), measured: { width: 180, height: 70 } }
    const spots = hotspotsFor([measured, node('S', 300, 0, 24, 480, 'seq-section')])
    expect(spots).toEqual([
      { id: 'A', x: EXPORT_PADDING, y: EXPORT_PADDING, width: 180, height: 70 }
    ])
  })
})

describe('render queue', () => {
  let detach: (() => void) | null = null
  afterEach(() => {
    detach?.()
    detach = null
    vi.useRealTimers()
  })

  it('fails at once when no host is mounted', async () => {
    await expect(enqueueRender(file('A'))).rejects.toThrow('not mounted')
  })

  it('draws one diagram at a time, in order', async () => {
    detach = attachRenderHost()
    const first = enqueueRender(file('A'))
    const second = enqueueRender(file('B'))
    expect(currentRender()?.file.title).toBe('A')
    finishRender(currentRender()!.id, drawn)
    await expect(first).resolves.toEqual(drawn)
    expect(currentRender()?.file.title).toBe('B')
    finishRender(currentRender()!.id, new Error('no luck'))
    await expect(second).rejects.toThrow('no luck')
    expect(currentRender()).toBeNull()
  })

  it('gives up on a diagram that never draws, and goes on', async () => {
    vi.useFakeTimers()
    detach = attachRenderHost()
    const stuck = enqueueRender(file('A'))
    const next = enqueueRender(file('B'))
    vi.advanceTimersByTime(RENDER_TIMEOUT_MS)
    await expect(stuck).rejects.toThrow('Timed out')
    expect(currentRender()?.file.title).toBe('B')
    finishRender(currentRender()!.id, drawn)
    await expect(next).resolves.toEqual(drawn)
  })

  it('rejects what is left when the host goes away', async () => {
    detach = attachRenderHost()
    const pending = [enqueueRender(file('A')), enqueueRender(file('B'))]
    detach()
    detach = null
    for (const job of pending) await expect(job).rejects.toThrow('closed')
    expect(currentRender()).toBeNull()
  })
})

describe('withInlineSvgStyles', () => {
  it('writes the computed style on SVG shapes during the capture, then restores it', async () => {
    document.body.innerHTML =
      '<div><svg><path class="edge" d="M0 0"/><path style="stroke: red" d="M1 1"/></svg><p>x</p></div>'
    const [plain, styled] = Array.from(document.querySelectorAll('path'))
    const seen = await withInlineSvgStyles(document.body, async () => [
      plain.getAttribute('style'),
      styled.getAttribute('style')
    ])
    expect(seen[0]).toContain('display')
    expect(seen[1]).toContain('stroke')
    expect(plain.hasAttribute('style')).toBe(false)
    expect(styled.getAttribute('style')).toBe('stroke: red')
    expect(document.querySelector('p')!.hasAttribute('style')).toBe(false)
  })

  it('restores the styles when the capture fails', async () => {
    document.body.innerHTML = '<svg><path d="M0 0"/></svg>'
    await expect(
      withInlineSvgStyles(document.body, () => Promise.reject(new Error('boom')))
    ).rejects.toThrow('boom')
    expect(document.querySelector('path')!.hasAttribute('style')).toBe(false)
  })
})
