import { describe, expect, it } from 'vitest'
import { naturalSvgWidth } from '../svg-size'
import { CANVAS_ZOOM, PREVIEW_ZOOM, clampZoom, stepZoom, wheelZoom } from '../zoom'

describe('stepZoom', () => {
  it('keeps the canvas to 10% steps within 30%–200%', () => {
    expect(stepZoom(1, 1)).toBe(1.1)
    expect(stepZoom(1, -1)).toBe(0.9)
    expect(stepZoom(2, 1)).toBe(2)
    expect(stepZoom(0.3, -1)).toBe(0.3)
    expect(stepZoom(1.05, 1, CANVAS_ZOOM)).toBe(1.1)
  })

  it('takes bigger steps at high zoom in the preview', () => {
    expect(stepZoom(1.9, 1, PREVIEW_ZOOM)).toBe(2)
    expect(stepZoom(2, 1, PREVIEW_ZOOM)).toBe(2.5)
    expect(stepZoom(2.5, -1, PREVIEW_ZOOM)).toBe(2)
    expect(stepZoom(2, -1, PREVIEW_ZOOM)).toBe(1.9)
    expect(stepZoom(5, 1, PREVIEW_ZOOM)).toBe(6)
    expect(stepZoom(6, -1, PREVIEW_ZOOM)).toBe(5)
    expect(stepZoom(5, -1, PREVIEW_ZOOM)).toBe(4.5)
    expect(stepZoom(10, 1, PREVIEW_ZOOM)).toBe(10)
  })

  it('goes down to 10% in the preview', () => {
    expect(stepZoom(0.3, -1, PREVIEW_ZOOM)).toBe(0.2)
    expect(stepZoom(0.1, -1, PREVIEW_ZOOM)).toBe(0.1)
  })
})

describe('wheelZoom', () => {
  it('zooms in on a wheel up, out on a wheel down, within the limits', () => {
    expect(wheelZoom(1, -100, PREVIEW_ZOOM)).toBeGreaterThan(1)
    expect(wheelZoom(1, 100, PREVIEW_ZOOM)).toBeLessThan(1)
    expect(wheelZoom(9.9, -10_000, PREVIEW_ZOOM)).toBe(PREVIEW_ZOOM.max)
    expect(wheelZoom(0.11, 10_000, PREVIEW_ZOOM)).toBe(PREVIEW_ZOOM.min)
  })
})

describe('clampZoom', () => {
  it('defaults to the canvas range', () => {
    expect(clampZoom(5)).toBe(2)
    expect(clampZoom(5, PREVIEW_ZOOM)).toBe(5)
  })
})

describe('naturalSvgWidth', () => {
  it('reads the max-width Mermaid writes', () => {
    const svg =
      '<svg id="m" width="100%" style="max-width: 476.5px;" viewBox="-8 -8 476.5 230"><g/></svg>'
    expect(naturalSvgWidth(svg)).toBe(476.5)
  })

  it('falls back to the viewBox width', () => {
    expect(naturalSvgWidth('<svg viewBox="0 0 320 100"></svg>')).toBe(320)
  })

  it('is null without a size', () => {
    expect(naturalSvgWidth('<svg width="100%"></svg>')).toBeNull()
    expect(naturalSvgWidth('not svg')).toBeNull()
  })
})
