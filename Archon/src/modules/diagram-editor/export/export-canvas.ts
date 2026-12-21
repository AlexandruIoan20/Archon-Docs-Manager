import { getNodesBounds, type Rect } from '@xyflow/react'
import { toPng, toSvg } from 'html-to-image'
import type { FlowNode } from '../utils/graph-mapping'
import {
  bytesFromDataUrl,
  canvasBackground,
  svgFromDataUrl,
  type ExportImage
} from './export-image'
import { withInlineSvgStyles } from './svg-styles'

export const EXPORT_PADDING = 24
export const PNG_PIXEL_RATIO = 2

/** Editing UI inside the viewport, left out of the image. */
const EXCLUDED_CLASSES = [
  'react-flow__handle',
  'react-flow__resize-control',
  'react-flow__nodesselection',
  'ar-node-ring',
  'ar-node-toolbar'
]

export function keepInExport(node: HTMLElement): boolean {
  const classes = node.classList
  if (!classes) return true
  return !EXCLUDED_CLASSES.some((name) => classes.contains(name))
}

/** The image frame: the nodes' bounds plus the padding, at 100%. */
export function exportFrame(bounds: Rect): {
  width: number
  height: number
  transform: string
} {
  const width = Math.ceil(bounds.width + EXPORT_PADDING * 2)
  const height = Math.ceil(bounds.height + EXPORT_PADDING * 2)
  const x = EXPORT_PADDING - bounds.x
  const y = EXPORT_PADDING - bounds.y
  return { width, height, transform: `translate(${x}px, ${y}px) scale(1)` }
}

/** The `.react-flow__viewport` of the tab's canvas. */
export function findViewport(tabId: string): HTMLElement {
  const viewport = document.querySelector<HTMLElement>(
    `[data-diagram-tab="${CSS.escape(tabId)}"] .react-flow__viewport`
  )
  if (!viewport) throw new Error('The diagram is not on screen')
  return viewport
}

type HtmlToImageOptions = NonNullable<Parameters<typeof toSvg>[1]>

export interface CaptureOptions {
  /** Leave the web fonts out: the page the SVG goes into brings them (plan 24). */
  skipFonts?: boolean
}

function frameOptions(
  nodes: readonly FlowNode[],
  { skipFonts = false }: CaptureOptions = {}
): {
  width: number
  height: number
  options: HtmlToImageOptions
} {
  if (nodes.length === 0) throw new Error('The diagram is empty')
  const { width, height, transform } = exportFrame(getNodesBounds([...nodes]))
  return {
    width,
    height,
    options: {
      width,
      height,
      backgroundColor: canvasBackground(),
      filter: keepInExport,
      skipFonts,
      // The clone is framed on the nodes; the canvas on screen does not move.
      style: { width: `${width}px`, height: `${height}px`, transform }
    }
  }
}

/** The whole diagram drawn in `viewport` (a `.react-flow__viewport`) as SVG. */
export async function viewportToSvg(
  viewport: HTMLElement,
  nodes: readonly FlowNode[],
  capture?: CaptureOptions
): Promise<ExportImage> {
  const { width, height, options } = frameOptions(nodes, capture)
  const dataUrl = await withInlineSvgStyles(viewport, () => toSvg(viewport, options))
  return { svg: svgFromDataUrl(dataUrl), width, height }
}

/** The whole diagram as SVG, whatever part of it is on screen. */
export function canvasToSvg(tabId: string, nodes: readonly FlowNode[]): Promise<ExportImage> {
  return viewportToSvg(findViewport(tabId), nodes)
}

export async function canvasToPng(tabId: string, nodes: readonly FlowNode[]): Promise<Uint8Array> {
  const { options } = frameOptions(nodes)
  const viewport = findViewport(tabId)
  return bytesFromDataUrl(
    await withInlineSvgStyles(viewport, () =>
      toPng(viewport, { ...options, pixelRatio: PNG_PIXEL_RATIO })
    )
  )
}
