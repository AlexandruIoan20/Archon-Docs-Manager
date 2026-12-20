import { describe, expect, it } from 'vitest'
import { VIEWER_CSP } from '../build/build-html'
import { jsonForScript } from '../build/json-for-script'
import { tokenNames } from '../build/theme-css'
import { samplePage } from './sample-page'

describe('jsonForScript', () => {
  it('cannot close the script tag and still parses to the same value', () => {
    const value = { label: '</script><script>alert(1)</script> & \u2028' }
    const json = jsonForScript(value)
    expect(json).not.toMatch(/[<>&\u2028]/)
    expect(JSON.parse(json)).toEqual(value)
  })
})

describe('buildHtml', () => {
  it('is one document that may not load anything from outside', async () => {
    const html = await samplePage()
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
    expect(html).toContain(`content="${VIEWER_CSP}"`)
    expect(VIEWER_CSP).toContain("default-src 'none'")
    expect(html).not.toMatch(/<(script|link|img)[^>]+(src|href)=/i)
    expect(html).toContain('<title>SOC &#60;Demo&#62;</title>')
    expect(html).toContain('data-theme="dark"')
  })

  it('keeps user text from closing its script tag', async () => {
    const html = await samplePage()
    expect(html.match(/<\/script>/g)).toHaveLength(2)
  })
})

describe('tokenNames', () => {
  it('lists every custom property the theme defines, once', () => {
    expect(tokenNames(':root { --bg: #000; --text: #fff }\n[x] { --bg: #111 }')).toEqual([
      '--bg',
      '--text'
    ])
  })
})
