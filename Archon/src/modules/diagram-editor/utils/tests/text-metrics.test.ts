import { describe, expect, it, vi } from 'vitest'
import {
  createCanvasMeasurer,
  cssFont,
  lineHeight,
  whenFontsReady,
  wrapped,
  wrapText
} from '../text-metrics'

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

  it('wraps at spaces after a number of characters, cuts long words, keeps newlines', () => {
    expect(wrapText('one two three four', 9)).toEqual(['one two', 'three', 'four'])
    expect(wrapText('incomprehensibility x', 8)).toEqual(['incompre', 'hensibil', 'ity x'])
    expect(wrapText('a\nb', 50)).toEqual(['a', 'b'])
    expect(wrapText('  spaced   out  ', 50)).toEqual(['spaced out'])
    expect(wrapText('', 10)).toEqual([''])
    expect(wrapped('Isolate the compromised endpoint', 24)).toBe(
      'Isolate the compromised\nendpoint'
    )
  })

  it('runs at once when no fonts are pending', () => {
    const run = vi.fn()
    whenFontsReady(run)
    expect(run).toHaveBeenCalledOnce()
  })
})
