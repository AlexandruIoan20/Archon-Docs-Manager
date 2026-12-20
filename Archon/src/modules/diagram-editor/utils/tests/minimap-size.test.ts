import { describe, expect, it } from 'vitest'
import { hintRaised } from '../canvas-layout'
import { clampMinimapSize, resizeFromTopLeft } from '../minimap-size'

const ROOMY = { width: 2000, height: 1500 }

describe('minimap size', () => {
  it('keeps the size within 120×80 and 480×320', () => {
    expect(clampMinimapSize({ width: 240, height: 160 }, ROOMY)).toEqual({
      width: 240,
      height: 160
    })
    expect(clampMinimapSize({ width: 40, height: 20 }, ROOMY)).toEqual({ width: 120, height: 80 })
    expect(clampMinimapSize({ width: 900, height: 900 }, ROOMY)).toEqual({
      width: 480,
      height: 320
    })
  })

  it('never takes more than 40% of the canvas, but not below the smallest size', () => {
    expect(clampMinimapSize({ width: 480, height: 320 }, { width: 800, height: 600 })).toEqual({
      width: 320,
      height: 240
    })
    expect(clampMinimapSize({ width: 480, height: 320 }, { width: 200, height: 100 })).toEqual({
      width: 120,
      height: 80
    })
    // An unmeasured canvas counts as roomy.
    expect(clampMinimapSize({ width: 400, height: 300 }, { width: 0, height: 0 })).toEqual({
      width: 400,
      height: 300
    })
  })

  it('grows when the top-left corner is dragged left and up', () => {
    const start = { width: 120, height: 80 }
    expect(resizeFromTopLeft(start, { x: -60, y: -40 })).toEqual({ width: 180, height: 120 })
    expect(resizeFromTopLeft(start, { x: 20, y: 10 })).toEqual({ width: 100, height: 70 })
  })

  it('keeps the ratio with Shift, following the axis dragged further', () => {
    const start = { width: 120, height: 80 }
    expect(resizeFromTopLeft(start, { x: -60, y: -5 }, { keepRatio: true })).toEqual({
      width: 180,
      height: 120
    })
    expect(resizeFromTopLeft(start, { x: 0, y: -40 }, { keepRatio: true })).toEqual({
      width: 180,
      height: 120
    })
  })

  it('raises the hint sooner when the minimap is wider', () => {
    expect(hintRaised(0, 480)).toBe(false)
    expect(hintRaised(700, 120)).toBe(false)
    expect(hintRaised(700, 240)).toBe(true)
    expect(hintRaised(900, 240)).toBe(false)
  })
})
