import { describe, expect, it, vi } from 'vitest'
import {
  createCanvasMeasurer,
  cssFont,
  lineHeight,
  whenFontsReady,
  wrapLines
} from '../text-metrics'

const measure = (text: string): number => text.length * 7

describe('text metrics', () => {
  it('writes node fonts as a CSS shorthand', () => {
    expect(cssFont({ size: 13, weight: 600, lineHeight: 1.3 })).toMatch(
      /^600 13px 'Inter Variable'/
    )
    expect(lineHeight({ size: 10, weight: 400, lineHeight: 1.35 })).toBeCloseTo(13.5)
  })

  it('measures empty text as nothing, and the same text the same way', () => {
    const measurer = createCanvasMeasurer()
    expect(measurer('', '13px x')).toBe(0)
    const once = measurer('Contain host', '13px x')
    expect(once).toBeGreaterThan(0)
    expect(measurer('Contain host', '13px x')).toBe(once)
    // Without a canvas, a larger font is wider.
    expect(measurer('Contain host', '26px x')).toBeGreaterThan(once)
  })

  it('wraps at spaces, keeps long words whole and keeps newlines', () => {
    expect(wrapLines('one two three four', 70, 'f', measure)).toEqual(['one two', 'three four'])
    expect(wrapLines('incomprehensibility x', 35, 'f', measure)).toEqual([
      'incomprehensibility',
      'x'
    ])
    expect(wrapLines('a\nb', 500, 'f', measure)).toEqual(['a', 'b'])
  })

  it('runs at once when no fonts are pending', () => {
    const run = vi.fn()
    whenFontsReady(run)
    expect(run).toHaveBeenCalledOnce()
  })
})
