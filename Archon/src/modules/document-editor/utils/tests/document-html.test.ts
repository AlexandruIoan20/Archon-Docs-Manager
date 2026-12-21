import { describe, expect, it } from 'vitest'
import type { ArchonDocument } from '@/core/types'
import { documentToHtml, isSafeHref } from '../document-html'

const doc = (content: unknown[]): ArchonDocument =>
  ({ title: 'T', tags: [], content: { type: 'doc', content } }) as unknown as ArchonDocument

const text = (value: string, href?: string): unknown => ({
  type: 'text',
  text: value,
  ...(href ? { marks: [{ type: 'link', attrs: { href } }] } : {})
})

describe('documentToHtml', () => {
  it('renders headings, lists and code with the editor schema', () => {
    const html = documentToHtml(
      doc([
        { type: 'heading', attrs: { level: 2 }, content: [text('Scope')] },
        {
          type: 'bulletList',
          content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [text('One')] }] }]
        },
        { type: 'codeBlock', content: [text('isolate --host <h>')] }
      ])
    )
    expect(html).toContain('<h2>Scope</h2>')
    expect(html).toContain('<li><p>One</p></li>')
    expect(html).toContain('isolate --host &lt;h&gt;')
  })

  it('keeps web links, opening outside, and turns other links into text', () => {
    const html = documentToHtml(
      doc([
        {
          type: 'paragraph',
          content: [
            text('ok', 'https://example.com'),
            text(' '),
            text('bad', 'javascript:alert(1)')
          ]
        }
      ])
    )
    expect(html).toContain('href="https://example.com"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).not.toContain('javascript:')
    expect(html).toMatch(/<\/a> bad<\/p>/)
  })

  it('keeps the text of a document the schema cannot read', () => {
    const html = documentToHtml(doc([{ type: 'futureWidget', content: [text('Still <here>')] }]))
    expect(html).toBe('<p>Still &lt;here&gt;</p>')
  })
})

describe('isSafeHref', () => {
  it('accepts http, https and mailto only', () => {
    expect(isSafeHref('https://a.b')).toBe(true)
    expect(isSafeHref('mailto:soc@a.b')).toBe(true)
    expect(isSafeHref('javascript:alert(1)')).toBe(false)
    expect(isSafeHref('data:text/html,x')).toBe(false)
    expect(isSafeHref('relative/path')).toBe(false)
  })
})
