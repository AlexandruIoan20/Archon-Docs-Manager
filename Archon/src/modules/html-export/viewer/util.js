/* global AV */
// Shared helpers of the workspace viewer (plan 24). Plain browser JavaScript:
// the exported page has no build step and no dependencies.

const SVG_NS = 'http://www.w3.org/2000/svg'

/** `el('button', { className, text, attrs, on }, [children])` */
AV.el = function el(tag, props, children) {
  const node = document.createElement(tag)
  const p = props || {}
  if (p.className) node.className = p.className
  if (p.text !== undefined) node.textContent = p.text
  for (const [name, value] of Object.entries(p.attrs || {})) {
    if (value !== null && value !== undefined && value !== false) node.setAttribute(name, value)
  }
  for (const [type, handler] of Object.entries(p.on || {})) node.addEventListener(type, handler)
  for (const child of children || []) if (child) node.append(child)
  return node
}

/** An icon from the app's registry, stroke-based on a 24×24 grid. */
AV.icon = function icon(name, size) {
  const svg = document.createElementNS(SVG_NS, 'svg')
  const px = String(size || 14)
  svg.setAttribute('width', px)
  svg.setAttribute('height', px)
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.5')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')
  for (const part of AV.icons[name] || []) {
    const path = document.createElementNS(SVG_NS, 'path')
    path.setAttribute('d', typeof part === 'string' ? part : part.d)
    if (typeof part !== 'string') path.setAttribute('stroke-width', String(part.strokeWidth))
    svg.append(path)
  }
  return svg
}

/** gzip + base64 → text, with the browser's own `DecompressionStream`. */
AV.inflate = async function inflate(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const stream = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).text()
}

/**
 * The SVG of a diagram as a live element. It was drawn by the app, but it is
 * parsed defensively all the same: no scripts, no handlers, no script links.
 */
AV.parseSvg = function parseSvg(text) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const root = doc.documentElement
  if (!root || root.nodeName.toLowerCase() !== 'svg') throw new Error('Unreadable diagram')
  for (const node of Array.from(root.querySelectorAll('script, iframe, object, embed'))) {
    node.remove()
  }
  for (const node of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const { name, value } of Array.from(node.attributes)) {
      const lower = name.toLowerCase()
      const scriptLink = lower.endsWith('href') && /^\s*javascript:/i.test(value)
      if (lower.startsWith('on') || scriptLink) node.removeAttribute(name)
    }
  }
  return document.importNode(root, true)
}

/** `c4-container` → `C4 container`. */
AV.formatType = function formatType(type) {
  const words = String(type || '').split('-')
  const text = words.join(' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

AV.formatDate = function formatDate(iso) {
  const date = new Date(iso)
  return isNaN(date.getTime()) ? '' : date.toLocaleString()
}

/** `#/Playbooks/Triage.ardiag?node=N3` ⇄ `{ path, node }`. Segments are encoded. */
AV.parseHash = function parseHash(hash) {
  const raw = String(hash || '').replace(/^#\/?/, '')
  const [pathPart, query] = raw.split('?')
  const path = pathPart
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment)
      } catch {
        return segment
      }
    })
    .join('/')
  const node = new URLSearchParams(query || '').get('node')
  return { path, node }
}

AV.formatHash = function formatHash(path, node) {
  const encoded = path.split('/').map(encodeURIComponent).join('/')
  return `#/${encoded}${node ? `?node=${encodeURIComponent(node)}` : ''}`
}

AV.clamp = function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}
