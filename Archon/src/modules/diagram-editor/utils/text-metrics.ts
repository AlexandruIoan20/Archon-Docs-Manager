import { NODE_FONT_FAMILY, type FontSpec } from '../constants/node-metrics'

/** The width of `text` drawn in `font` (a CSS `font` shorthand), in px. */
export type MeasureText = (text: string, font: string) => number

/** The CSS `font` shorthand of a node font. */
export const cssFont = ({ size, weight }: FontSpec): string =>
  `${weight} ${size}px ${NODE_FONT_FAMILY}`

/** One line of `font`, in px. */
export const lineHeight = ({ size, lineHeight: ratio }: FontSpec): number => size * ratio

/** Without a canvas (tests, very old engines): an average glyph is about half an em wide. */
function approximate(text: string, font: string): number {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 13)
  return text.length * size * 0.55
}

/**
 * Measures with an off-screen canvas, the way the browser draws the text,
 * without touching the page layout. Results are cached per font and text.
 */
export function createCanvasMeasurer(): MeasureText {
  const context =
    typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1).getContext('2d')
  const cache = new Map<string, number>()
  return (text, font) => {
    if (!text) return 0
    const key = `${font}\u0000${text}`
    let width = cache.get(key)
    if (width === undefined) {
      if (context) {
        context.font = font
        width = context.measureText(text).width
      } else {
        width = approximate(text, font)
      }
      cache.set(key, width)
    }
    return width
  }
}

/** Runs `run` once the bundled fonts are in: a measure before that uses a fallback font. */
export function whenFontsReady(run: () => void): void {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts
  if (!fonts || fonts.status === 'loaded') return run()
  void fonts.ready.then(run)
}

/**
 * `text` broken into lines of at most `maxChars` characters, at spaces; a word
 * longer than a line is cut. Newlines are kept. Nodes draw their text with
 * these lines, so diagrams with long and short labels keep a similar width.
 */
export function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      for (let start = 0; start < word.length; start += maxChars) {
        const piece = word.slice(start, start + maxChars)
        if (!line) line = piece
        else if (line.length + 1 + piece.length <= maxChars) line = `${line} ${piece}`
        else {
          lines.push(line)
          line = piece
        }
      }
    }
    lines.push(line)
  }
  return lines
}

/** `text` as `wrapText` breaks it, one line under the other (`white-space: pre-line`). */
export const wrapped = (text: string, maxChars: number): string =>
  wrapText(text, maxChars).join('\n')
