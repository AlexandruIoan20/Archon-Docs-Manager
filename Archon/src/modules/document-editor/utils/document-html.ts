import { generateHTML, type JSONContent } from '@tiptap/core'
import type { ArchonDocument } from '@/core/types'
import { DOCUMENT_EXTENSIONS } from '../components/extensions'
import proseCss from '../styles/prose.css?raw'

/** The document typography (`.doc-prose`), for pages outside the app (plan 24). */
export const DOCUMENT_PROSE_CSS: string = proseCss

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

/** A link the page may open: absolute, and only to the web or to mail. */
export function isSafeHref(href: string): boolean {
  try {
    return SAFE_PROTOCOLS.has(new URL(href).protocol)
  } catch {
    return false
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

/** Every text in the tree, one paragraph per block: what is left of a document the schema refuses. */
function plainText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const { text, content } = node as { text?: unknown; content?: unknown }
  if (typeof text === 'string') return text
  return Array.isArray(content) ? content.map(plainText).join('') : ''
}

function fallbackHtml(content: { content?: unknown[] }): string {
  return (content.content ?? [])
    .map(plainText)
    .filter(Boolean)
    .map((text) => `<p>${escapeHtml(text)}</p>`)
    .join('')
}

/** Unsafe links become plain text; event handler attributes go; safe links open outside. */
function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  for (const element of Array.from(doc.body.querySelectorAll('*'))) {
    for (const { name } of Array.from(element.attributes)) {
      if (name.toLowerCase().startsWith('on')) element.removeAttribute(name)
    }
  }
  for (const link of Array.from(doc.body.querySelectorAll('a'))) {
    const href = link.getAttribute('href') ?? ''
    if (isSafeHref(href)) {
      link.setAttribute('target', '_blank')
      link.setAttribute('rel', 'noopener noreferrer')
    } else {
      link.replaceWith(...Array.from(link.childNodes))
    }
  }
  return doc.body.innerHTML
}

/**
 * A document's body as HTML, through the same schema the editor uses; a file
 * from a newer version the schema cannot read keeps at least its text.
 */
export function documentToHtml(file: ArchonDocument): string {
  let html: string
  try {
    html = generateHTML(file.content as JSONContent, DOCUMENT_EXTENSIONS)
  } catch {
    html = fallbackHtml(file.content)
  }
  return sanitize(html)
}
