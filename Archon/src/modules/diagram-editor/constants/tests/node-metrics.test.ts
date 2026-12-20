/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { C4_METRICS, DIAMOND_METRICS, SHAPE_METRICS, SOAR_METRICS } from '../node-metrics'

// Read from disk (Vitest runs from the project root): it hands `?raw` stylesheets over empty.
const stylesheet = (name: string): string =>
  readFileSync(resolve('src/modules/diagram-editor/styles', name), 'utf8')
const nodesCss = stylesheet('nodes.css')
const c4Css = stylesheet('c4.css')
const toolsCss = stylesheet('tools.css')

/** The px value a stylesheet declares for `--name`. */
function cssVar(css: string, name: string): number {
  const match = new RegExp(`--${name}:\\s*([\\d.]+)px`).exec(css)
  if (!match) throw new Error(`--${name} is not declared`)
  return Number(match[1])
}

describe('node metrics', () => {
  it('match what the stylesheets lay text out with', () => {
    expect(cssVar(nodesCss, 'node-pad-x')).toBe(SOAR_METRICS.padX)
    expect(cssVar(nodesCss, 'node-icon-size')).toBe(SOAR_METRICS.iconSize)
    expect(cssVar(nodesCss, 'node-gap')).toBe(SOAR_METRICS.gap)
    expect(cssVar(nodesCss, 'node-title-size')).toBe(SOAR_METRICS.title.size)
    expect(cssVar(nodesCss, 'node-subtitle-size')).toBe(SOAR_METRICS.subtitle.size)

    expect(cssVar(nodesCss, 'diamond-pad-x')).toBe(DIAMOND_METRICS.padX)
    expect(cssVar(nodesCss, 'diamond-icon-size')).toBe(DIAMOND_METRICS.iconSize)
    expect(cssVar(nodesCss, 'diamond-title-size')).toBe(DIAMOND_METRICS.title.size)

    expect(cssVar(c4Css, 'c4-pad-x')).toBe(C4_METRICS.padX)
    expect(cssVar(c4Css, 'c4-pad-y')).toBe(C4_METRICS.padY)
    expect(cssVar(c4Css, 'c4-description-gap')).toBe(C4_METRICS.descriptionGap)
    expect(cssVar(c4Css, 'c4-person-body-top')).toBe(C4_METRICS.personBodyTop)
    expect(cssVar(c4Css, 'c4-person-pad-top')).toBe(C4_METRICS.personPadTop)
    expect(cssVar(c4Css, 'c4-head-size')).toBe(C4_METRICS.headSize)
    expect(cssVar(c4Css, 'c4-cylinder-pad-top')).toBe(C4_METRICS.cylinderPadTop)

    expect(cssVar(toolsCss, 'shape-pad-x')).toBe(SHAPE_METRICS.padX)
    expect(cssVar(toolsCss, 'shape-pad-y')).toBe(SHAPE_METRICS.padY)
  })
})
