import { isC4, isSequenceSeparator, NODE_KINDS } from '../constants/node-kinds'
import {
  C4_METRICS,
  DIAMOND_METRICS,
  SHAPE_METRICS,
  SOAR_METRICS,
  WRAP_CHARS,
  type FontSpec
} from '../constants/node-metrics'
import { c4TypeLine } from '../components/nodes/c4-labels'
import type { FlowNode } from './graph-mapping'
import { isFreeForm } from './node-factory'
import { cssFont, lineHeight, wrapText, type MeasureText } from './text-metrics'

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

/** `text` broken as the node draws it: its lines, how wide and how tall they are. */
function block(text: string, maxChars: number, font: FontSpec, measure: MeasureText): Size {
  if (!text) return { width: 0, height: 0 }
  const lines = wrapText(text, maxChars)
  return { width: widest(lines, font, measure), height: lines.length * lineHeight(font) }
}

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
    return block(data.label, WRAP_CHARS.shape, font, measure)
  }

  if (isC4(type)) {
    const { gap } = C4_METRICS
    const name = block(data.label || kind.label, WRAP_CHARS.c4Name, C4_METRICS.name, measure)
    const typeLine = block(c4TypeLine(type!, data), WRAP_CHARS.c4Type, C4_METRICS.type, measure)
    const description = block(
      data.description,
      WRAP_CHARS.c4Description,
      C4_METRICS.description,
      measure
    )
    let height = name.height + gap + typeLine.height
    if (data.description) height += gap + C4_METRICS.descriptionGap + description.height
    return { width: Math.max(name.width, typeLine.width, description.width), height }
  }

  const title = data.label || kind.label
  if (kind.shape === 'diamond') {
    const { title: font, iconSize, gap } = DIAMOND_METRICS
    const text = block(title, WRAP_CHARS.diamond, font, measure)
    return { width: Math.max(iconSize, text.width), height: iconSize + gap + text.height }
  }

  const titleBlock = block(title, WRAP_CHARS.title, SOAR_METRICS.title, measure)
  const subtitle = block(data.subtitle, WRAP_CHARS.subtitle, SOAR_METRICS.subtitle, measure)
  return {
    width: Math.max(titleBlock.width, subtitle.width),
    height: titleBlock.height + subtitle.height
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
