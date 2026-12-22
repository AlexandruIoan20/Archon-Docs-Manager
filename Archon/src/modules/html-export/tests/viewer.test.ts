import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { samplePage } from './sample-page'

type PageWindow = JSDOM['window']

/** The exported page, scripts running, opened at `hash`. */
async function open(
  hash = '',
  base = 'https://intranet.test/exports/soc.html'
): Promise<PageWindow> {
  const dom = new JSDOM(await samplePage(), { runScripts: 'dangerously', url: `${base}${hash}` })
  await settle(dom.window)
  return dom.window
}

/** Lets hash changes and the diagram's async drawing run. */
const settle = (win: PageWindow): Promise<void> =>
  new Promise((resolve) => win.setTimeout(resolve, 20))

const texts = (win: PageWindow, selector: string): string[] =>
  Array.from(win.document.querySelectorAll(selector)).map((el) => el.textContent ?? '')

const hotspot = (win: PageWindow, label: string): HTMLElement =>
  win.document.querySelector<HTMLElement>(`.av-hotspot[aria-label="${label}"]`)!

describe('workspace viewer', () => {
  it('shows the tree and a summary before anything is picked', async () => {
    const win = await open()
    expect(texts(win, '.av-list[role="tree"] .av-row span')).toEqual([
      'Playbooks',
      'Triage',
      'Broken',
      'Runbook'
    ])
    expect(win.document.querySelector('.av-row.is-failed')?.textContent).toBe('Broken')
    expect(win.document.querySelector('.av-welcome')?.textContent).toContain(
      '1 diagrams · 1 documents'
    )
  })

  it('opens a diagram from the tree, with a clickable box per node', async () => {
    const win = await open()
    win.document.querySelector<HTMLElement>('[data-path="Playbooks/Triage.ardiag"]')!.click()
    await settle(win)
    expect(win.location.hash).toBe('#/Playbooks/Triage.ardiag')
    expect(win.document.querySelector('.av-view-head h1')?.textContent).toBe('Phishing triage')
    expect(win.document.querySelectorAll('.av-hotspot')).toHaveLength(3)
    const svg = win.document.querySelector('.av-svg')!
    expect(svg.hasAttribute('onload')).toBe(false)
    expect(win.document.querySelector('[aria-current="page"]')?.textContent).toBe('Triage')
  })

  it('explains a node on click: description, and the edges in and out', async () => {
    const win = await open('#/Playbooks/Triage.ardiag')
    hotspot(win, 'Malicious?').click()
    const panel = win.document.querySelector<HTMLElement>('.av-panel')!
    expect(panel.hidden).toBe(false)
    expect(panel.querySelector('h2')?.textContent).toBe('Malicious?')
    expect(panel.querySelector('.av-description')?.textContent).toBe('Score >= 70')
    const [incoming, outgoing] = Array.from(panel.querySelectorAll('.av-links'))
    expect(incoming.textContent).toContain('Alert')
    expect(outgoing.textContent).toContain('Isolate host')
    expect(outgoing.textContent).toContain('yes')
    expect(win.location.hash).toBe('#/Playbooks/Triage.ardiag?node=N2')

    outgoing.querySelector<HTMLElement>('.av-link')!.click()
    expect(panel.querySelector('h2')?.textContent).toBe('Isolate host')
    expect(hotspot(win, 'Isolate host').classList.contains('is-selected')).toBe(true)

    win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }))
    expect(panel.hidden).toBe(true)
  })

  it('works from a file, where the address may not follow the selection', async () => {
    const win = await open('#/Playbooks/Triage.ardiag', 'file:///exports/soc.html')
    hotspot(win, 'Alert').click()
    expect(win.document.querySelector('.av-panel h2')?.textContent).toBe('Alert')
  })

  it('shows user text as text', async () => {
    const win = await open('#/Playbooks/Triage.ardiag?node=N1')
    expect(win.document.querySelector('.av-description')?.textContent).toBe(
      'Mail gateway </script> report'
    )
    expect(win.document.querySelectorAll('.av-panel script')).toHaveLength(0)
  })

  it('finds nodes and documents by their words, and opens the result', async () => {
    const win = await open()
    const search = win.document.querySelector<HTMLInputElement>('.av-search')!
    search.value = 'edr'
    search.dispatchEvent(new win.Event('input'))
    expect(texts(win, '.av-result span')).toEqual(['Isolate host'])
    win.document.querySelector<HTMLElement>('.av-result')!.click()
    await settle(win)
    expect(win.location.hash).toBe('#/Playbooks/Triage.ardiag?node=N3')
    expect(win.document.querySelector('.av-panel h2')?.textContent).toBe('Isolate host')

    search.value = 'host'
    search.dispatchEvent(new win.Event('input'))
    expect(texts(win, '.av-result span')).toContain('Incident runbook')
  })

  it('opens what a node links to, from its panel or by double-click', async () => {
    const win = await open('#/Playbooks/Triage.ardiag?node=N3')
    const opens = win.document.querySelector<HTMLElement>(
      '.av-panel .av-link[title="Open Incident runbook"]'
    )!
    opens.click()
    await settle(win)
    expect(win.location.hash).toBe('#/Runbook.ardoc')

    win.location.hash = '#/Playbooks/Triage.ardiag?node=N1'
    await settle(win)
    expect(win.document.querySelector('.av-panel .av-link.is-outside')?.textContent).toBe(
      'Mail gateway guidenot exported'
    )
    hotspot(win, 'Isolate host').dispatchEvent(new win.MouseEvent('dblclick', { bubbles: true }))
    await settle(win)
    expect(win.location.hash).toBe('#/Runbook.ardoc')
  })

  it('shows what links to a file, and goes back to the node that does', async () => {
    const win = await open('#/Runbook.ardoc')
    const bars = win.document.querySelectorAll('.av-used-in')
    expect(bars[0].getAttribute('aria-label')).toBe('Used in')
    expect(bars[0].textContent).toBe('Used inPhishing triageIsolate host')
    expect(bars[1].textContent).toBe('DiagramsPhishing triage')
    bars[0].querySelector<HTMLElement>('.av-link')!.click()
    await settle(win)
    expect(win.location.hash).toBe('#/Playbooks/Triage.ardiag?node=N3')
    expect(win.document.querySelector('.av-panel h2')?.textContent).toBe('Isolate host')
    expect(win.document.querySelector('.av-view-head .av-used-in')?.textContent).toBe(
      'Used inIncident runbook'
    )
  })

  it('reads documents, and says which files could not be exported', async () => {
    const win = await open('#/Runbook.ardoc')
    expect(win.document.querySelector('.doc-title')?.textContent).toBe('Incident runbook')
    expect(win.document.querySelector('.doc-prose strong')?.textContent).toBe('host')

    win.location.hash = '#/Playbooks/Broken.ardiag'
    await settle(win)
    expect(win.document.querySelector('.av-welcome')?.textContent).toContain(
      'Could not be exported: bad'
    )
  })
})
