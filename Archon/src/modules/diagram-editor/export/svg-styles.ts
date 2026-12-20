/**
 * What an SVG shape takes from CSS. `html-to-image` copies the computed style
 * of every HTML element, but clones an `<svg>` as it is: its paths keep their
 * classes and lose the stylesheet, so edges would come out without a stroke.
 */
export const SVG_STYLE_PROPERTIES = [
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'opacity',
  'visibility',
  'display',
  'color',
  'font-family',
  'font-size',
  'font-weight',
  'text-anchor',
  'dominant-baseline'
] as const

/**
 * Runs `capture` with the computed style of every element inside an `<svg>`
 * under `root` written on the element itself, then puts each `style`
 * attribute back exactly as it was, even when the capture fails.
 */
export async function withInlineSvgStyles<T>(root: Element, capture: () => Promise<T>): Promise<T> {
  const saved = new Map<Element, string | null>()
  for (const element of root.querySelectorAll('svg *')) {
    if (!(element instanceof SVGElement)) continue
    const computed = getComputedStyle(element)
    saved.set(element, element.getAttribute('style'))
    for (const name of SVG_STYLE_PROPERTIES) {
      const value = computed.getPropertyValue(name)
      if (value) element.style.setProperty(name, value)
    }
  }
  try {
    return await capture()
  } finally {
    for (const [element, style] of saved) {
      if (style === null) element.removeAttribute('style')
      else element.setAttribute('style', style)
    }
  }
}
