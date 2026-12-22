import { describe, expect, it, vi } from 'vitest'
import { collectSite, findFolder, type CollectDeps } from '../collect/collect-site'
import { HOTSPOTS, resolveOutside, RUNBOOK, TREE, TRIAGE } from './site-fixture'

function deps(overrides: Partial<CollectDeps> = {}): CollectDeps {
  return {
    readTree: () => Promise.resolve(TREE),
    readDiagram: (path) =>
      path.endsWith('Broken.ardiag')
        ? Promise.reject(new Error('not valid JSON'))
        : Promise.resolve(TRIAGE),
    readDocument: () => Promise.resolve(RUNBOOK),
    renderers: {
      diagram: () =>
        Promise.resolve({ svg: '<svg/>', width: 640, height: 160, hotspots: HOTSPOTS }),
      document: () => '<p>Body</p>'
    },
    compress: undefined,
    now: () => new Date('2026-12-20T10:00:00Z'),
    ...overrides
  }
}

describe('collectSite', () => {
  it('collects the tree and every file, and marks the ones that fail', async () => {
    const onProgress = vi.fn()
    const { model, failed } = await collectSite('', 'SOC', deps({ onProgress }))
    expect(failed).toBe(1)
    expect(model.workspace).toBe('SOC')
    expect(model.exportedAt).toBe('2026-12-20T10:00:00.000Z')
    expect(model.tree.children.map((c) => c.name)).toEqual(['Playbooks', 'Runbook'])
    expect(model.files['Playbooks/Broken.ardiag']).toEqual({
      kind: 'failed',
      title: 'Broken',
      message: 'not valid JSON'
    })
    expect(model.files['Runbook.ardoc']).toEqual({
      kind: 'document',
      title: 'Incident runbook',
      tags: ['ir'],
      html: '<p>Body</p>',
      linked: [{ path: 'Playbooks/Triage.ardiag', title: 'Phishing triage' }]
    })
    const triage = model.files['Playbooks/Triage.ardiag']
    expect(triage).toMatchObject({
      kind: 'diagram',
      svg: '<svg/>',
      compressed: false,
      hotspots: HOTSPOTS
    })
    if (triage.kind !== 'diagram') throw new Error('expected a diagram')
    expect(triage.nodes[1]).toEqual({
      id: 'N2',
      type: 'decision',
      label: 'Malicious?',
      subtitle: '',
      description: 'Score >= 70',
      tags: [],
      link: null
    })
    expect(triage.edges).toContainEqual({ source: 'N2', target: 'N3', label: 'yes' })
    expect(onProgress).toHaveBeenLastCalledWith(3, 3)
  })

  it('turns links into paths, names the files left out, and drops the unknown ones', async () => {
    const all = await collectSite('', 'SOC', deps({ resolveFiles: resolveOutside }))
    const triage = all.model.files['Playbooks/Triage.ardiag']
    if (triage.kind !== 'diagram') throw new Error('expected a diagram')
    expect(triage.nodes.map((node) => node.link)).toEqual([
      { path: null, title: 'Mail gateway guide' },
      null,
      { path: 'Runbook.ardoc', title: 'Incident runbook' }
    ])

    // Without the index, a file left out cannot be named: the link goes.
    const folder = await collectSite('Playbooks', 'SOC', deps())
    const alone = folder.model.files['Playbooks/Triage.ardiag']
    if (alone.kind !== 'diagram') throw new Error('expected a diagram')
    expect(alone.nodes.map((node) => node.link)).toEqual([null, null, null])
  })

  it('exports a single folder, with workspace-relative paths', async () => {
    const { model } = await collectSite('Playbooks', 'SOC', deps())
    expect(model.scope).toBe('Playbooks')
    expect(model.tree.name).toBe('Playbooks')
    expect(Object.keys(model.files).sort()).toEqual([
      'Playbooks/Broken.ardiag',
      'Playbooks/Triage.ardiag'
    ])
  })

  it('compresses the SVGs it is given a compressor for', async () => {
    const { model } = await collectSite(
      '',
      'SOC',
      deps({ compress: (t) => Promise.resolve(`gz(${t})`) })
    )
    expect(model.files['Playbooks/Triage.ardiag']).toMatchObject({
      svg: 'gz(<svg/>)',
      compressed: true
    })
  })

  it('fails when the folder is gone', async () => {
    await expect(collectSite('Nope', 'SOC', deps())).rejects.toThrow('no longer exists')
  })
})

describe('findFolder', () => {
  it('walks down to a nested folder and nowhere else', () => {
    expect(findFolder(TREE, 'Playbooks')?.name).toBe('Playbooks')
    expect(findFolder(TREE, '')).toBe(TREE)
    expect(findFolder(TREE, 'Play')).toBeNull()
  })
})
