import { isC4, isSequenceSeparator, NODE_KINDS } from '../constants/node-kinds'
import {
  C4_METRICS,
  DIAMOND_METRICS,
  SHAPE_METRICS,
  SOAR_METRICS,
  type FontSpec
} from '../constants/node-metrics'
import { c4TypeLine } from '../components/nodes/c4-labels'
import type { FlowNode } from './graph-mapping'
import { isFreeForm } from './node-factory'
import { cssFont, lineHeight, wrapLines, type MeasureText } from './text-metrics'

export interface Size {
  width: number
  height: number
}

/**
 * The small padding around the text of a fitted node, where its stylesheet
 * has none of its own (SOAR rectangles and the diamond centre vertically).
 */
export const FIT_PADDING = { x: SOAR_METRICS.padX, y: 8 } as const

const widest = (texts: readonly string[], font: FontSpec, measure: MeasureText): number =>
  Math.max(0, ...texts.map((text) => measure(text, cssFont(font))))

/**
 * The smallest box the node's text fits in, without the node's own chrome
 * (icon, padding, outline). `null` for nodes not sized by their text: C4
 * boundaries frame others, sequence separators divide them.
 */
export function contentSize(node: FlowNode, measure: MeasureText): Size | null {
  const { type, data } = node
  if (type === 'c4-boundary' || isSequenceSeparator(type)) return null
  const kind = NODE_KINDS[type ?? 'element'] ?? NODE_KINDS.element

  if (isFreeForm(type)) {
    const font: FontSpec = {
      size: data.fontSize ?? SHAPE_METRICS.defaultFontSize,
      weight: 400,
      lineHeight: SHAPE_METRICS.lineHeight
    }
    if (!data.label) return { width: 0, height: 0 }
    const lines = data.label.split('\n')
    return { width: widest(lines, font, measure), height: lines.length * lineHeight(font) }
  }

  if (isC4(type)) {
    const { name, type: typeFont, description } = C4_METRICS
    const label = data.label || kind.label
    const typeLine = c4TypeLine(type!, data)
    const descFont = cssFont(description)
    const words = data.description.split(/\s+/).filter(Boolean)
    const width = Math.max(
      widest([label], name, measure),
      widest([typeLine], typeFont, measure),
      Math.min(measure(data.description.replace(/\s+/g, ' '), descFont), C4_METRICS.textMax),
      widest(words, description, measure)
    )
    let height = lineHeight(name) + C4_METRICS.gap + lineHeight(typeFont)
    if (data.description) {
      const lines = wrapLines(data.description, width, descFont, measure)
      height += C4_METRICS.gap + C4_METRICS.descriptionGap + lines.length * lineHeight(description)
    }
    return { width, height }
  }

  const title = data.label || kind.label
  if (kind.shape === 'diamond') {
    const { title: font, iconSize, gap } = DIAMOND_METRICS
    return {
      width: Math.max(iconSize, widest([title], font, measure)),
      height: iconSize + gap + lineHeight(font)
    }
  }

  const { title: titleFont, subtitle } = SOAR_METRICS
  return {
    width: Math.max(
      widest([title], titleFont, measure),
      widest([data.subtitle], subtitle, measure)
    ),
    height: lineHeight(titleFont) + (data.subtitle ? lineHeight(subtitle) : 0)
  }
}

/** The node's box around `content`: its kind's chrome added, at least its smallest size. */
export function boxFor(node: FlowNode, content: Size): Size {
  const kind = NODE_KINDS[node.type ?? 'element'] ?? NODE_KINDS.element
  const { width, height } = rawBox(node, content)
  return {
    width: Math.max(kind.minSize.width, Math.ceil(width)),
    height: Math.max(kind.minSize.height, Math.ceil(height))
  }
}

function rawBox({ type, data }: FlowNode, content: Size): Size {
  const kind = NODE_KINDS[type ?? 'element'] ?? NODE_KINDS.element

  if (isFreeForm(type)) {
    const stroke = 2 * (data.strokeWidth ?? SHAPE_METRICS.defaultStrokeWidth)
    const inner = {
      width: content.width + 2 * SHAPE_METRICS.padX,
      height: content.height + 2 * SHAPE_METRICS.padY
    }
    // The ellipse through the corners of the text box is √2 times as large.
    const scale = type === 'shape-ellipse' ? Math.SQRT2 : 1
    return { width: inner.width * scale + stroke, height: inner.height * scale + stroke }
  }

  if (isC4(type)) {
    const { padX, padY, border } = C4_METRICS
    const width = content.width + 2 * padX + 2 * border
    if (kind.shape === 'person') {
      const { personBodyTop, personPadTop, headSize } = C4_METRICS
      return {
        width: Math.max(width, headSize),
        height: personBodyTop + personPadTop + content.height + padY + 2 * border
      }
    }
    if (kind.shape === 'cylinder') {
      const body = C4_METRICS.cylinderPadTop + content.height + padY
      return { width, height: body / (1 - C4_METRICS.cylinderBottom) }
    }
    return { width, height: content.height + 2 * padY + 2 * border }
  }

  if (kind.shape === 'diamond') {
    // A w × h box fits in the diamond 2w × 2h (its corners touch the sides).
    return {
      width: 2 * content.width + 2 * DIAMOND_METRICS.padX,
      height: 2 * content.height + 2 * FIT_PADDING.y
    }
  }

  const { iconSize, gap, border } = SOAR_METRICS
  return {
    width: FIT_PADDING.x * 2 + iconSize + gap + content.width + 2 * border,
    height: Math.max(iconSize, content.height) + 2 * FIT_PADDING.y + 2 * border
  }
}
