import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ArchonDiagram, EditorTabRef, IndexedFile, SearchResult } from '@/core/types'
import { diagramFileSchema } from '@/core/schemas/diagram.schema'
import { useEditorStore, useSearchPaletteStore, useUiStore, useWorkspaceStore } from '@/store'
import { createArchonApiMock, type ArchonApiMock } from '@/test/archon-api-mock'
import { ok, SAMPLE_WORKSPACE } from '@/test/workspace-api-mock'
import { queryWrapper } from '@/test/render-with-query'
import { PHISHING } from '@/test/sample-diagram'
import type { DiagramStoreApi } from '../../store/diagram.store'
import { getStore } from '../../store/store-registry'
import { DiagramEditor } from '../DiagramEditor'
import { PropertiesPanel } from '../PropertiesPanel'

const initial = {
  editor: useEditorStore.getState(),
  ui: useUiStore.getState(),
  workspace: useWorkspaceStore.getState()
}
const panel = (): HTMLElement => screen.getByTestId('panel')
const linkOf = (store: DiagramStoreApi, id: string): string | null | undefined =>
  store.getState().nodes.find((n) => n.id === id)?.data.link

const RUNBOOK: IndexedFile = {
  fileId: 'runbook',
  relPath: 'docs/runbook.ardoc',
  kind: 'ardoc',
  title: 'Containment runbook',
  diagramType: null
}

const picked = (relPath: string, fileId: string, fileTitle: string): SearchResult => ({
  fileId,
  relPath,
  kind: relPath.endsWith('.ardoc') ? 'ardoc' : 'ardiag',
  fileTitle,
  nodeId: null,
  nodeLabel: null,
  snippet: '',
  score: -1
})

const CONTEXT: ArchonDiagram = diagramFileSchema.parse({
  version: '1.0.0',
  id: 'ctx',
  title: 'System context',
  type: 'c4-context',
  created: '2026-12-01T10:00:00.000Z',
  lastModified: '2026-12-01T10:00:00.000Z',
  data: {
    nodes: [
      { id: 'N1', type: 'c4-person', position: { x: 0, y: 0 }, data: { label: 'Customer' } },
      { id: 'N2', type: 'c4-system', position: { x: 300, y: 0 }, data: { label: 'Payments' } }
    ],
    edges: [{ id: 'E1', source: 'N1', target: 'N2', label: 'Pays with' }]
  }
})

describe('node links', () => {
  let mock: ArchonApiMock
  let tab: EditorTabRef

  async function renderEditor(diagram: ArchonDiagram = PHISHING): Promise<DiagramStoreApi> {
    mock.api.fs.readDiagram.mockResolvedValue(ok(diagram))
    render(
      <>
        <DiagramEditor tab={tab} />
        <div data-testid="panel">
          <PropertiesPanel tab={tab} />
        </div>
      </>,
      { wrapper: queryWrapper() }
    )
    await waitFor(() => expect(getStore(tab.tabId)).toBeDefined())
    await waitFor(() => expect(screen.getAllByTestId(/^rf__node-/)).toHaveLength(2))
    return getStore(tab.tabId) as DiagramStoreApi
  }

  const select = (store: DiagramStoreApi, id: string): void =>
    act(() => store.getState().selectNodes([id]))

  const pickInPalette = (result: SearchResult): void => {
    expect(useUiStore.getState().activeModal).toBe('command-palette')
    act(() => useSearchPaletteStore.getState().request.onPick?.(result))
  }

  beforeEach(() => {
    useEditorStore.setState(initial.editor, true)
    useUiStore.setState(initial.ui, true)
    useWorkspaceStore.setState(initial.workspace, true)
    useWorkspaceStore.getState().setCurrent(SAMPLE_WORKSPACE)
    mock = createArchonApiMock({ platform: 'linux' })
    window.archon = mock.api
    const tabId = useEditorStore.getState().openFile('flows/phishing.ardiag', 'ardiag')
    tab = { tabId, filePath: 'flows/phishing.ardiag', kind: 'ardiag' }
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    delete window.archon
  })

  it('links a node to a file picked in the palette, and opens it from its badge', async () => {
    mock.api.index.resolveFiles.mockResolvedValue(ok([RUNBOOK]))
    const store = await renderEditor()
    select(store, 'N2')
    fireEvent.click(within(panel()).getByRole('button', { name: 'Link to a file…' }))
    pickInPalette(picked(RUNBOOK.relPath, 'runbook', 'Containment runbook'))

    expect(linkOf(store, 'N2')).toBe('runbook')
    expect(store.getState().history.past).toHaveLength(1)
    expect(useUiStore.getState().toast?.message).toBe('Linked to Containment runbook')
    const badge = await screen.findByRole('button', { name: 'Open Containment runbook' })
    expect(within(panel()).getByText('docs/runbook.ardoc')).toBeInTheDocument()

    fireEvent.click(badge)
    expect(useEditorStore.getState().tabs.map((t) => t.relPath)).toContain('docs/runbook.ardoc')

    fireEvent.click(within(panel()).getByRole('button', { name: 'Remove link' }))
    expect(linkOf(store, 'N2')).toBeNull()
  })

  it('will not link a diagram to itself', async () => {
    const store = await renderEditor()
    select(store, 'N1')
    fireEvent.click(within(panel()).getByRole('button', { name: 'Link to a file…' }))
    pickInPalette(picked(tab.filePath, 'diag-1', 'Phishing triage'))
    expect(linkOf(store, 'N1')).toBeNull()
    expect(useUiStore.getState().toast).toMatchObject({ tone: 'error' })
  })

  it('follows a link on double-click, and marks one whose file is gone', async () => {
    mock.api.index.resolveFiles.mockResolvedValue(ok([RUNBOOK]))
    const linked = diagramFileSchema.parse({
      ...PHISHING,
      data: {
        ...PHISHING.data,
        nodes: [
          { ...PHISHING.data.nodes[0], data: { ...PHISHING.data.nodes[0].data, link: 'runbook' } },
          { ...PHISHING.data.nodes[1], data: { ...PHISHING.data.nodes[1].data, link: 'gone' } }
        ]
      }
    })
    const store = await renderEditor(linked)
    expect(await screen.findByRole('button', { name: 'Linked file not found' })).toHaveClass(
      'ar-node-link--broken'
    )
    fireEvent.doubleClick(screen.getByTestId('rf__node-N1'))
    expect(useEditorStore.getState().tabs.map((t) => t.relPath)).toContain('docs/runbook.ardoc')

    act(() => useEditorStore.getState().activate(tab.tabId))
    select(store, 'N2')
    expect(await within(panel()).findByRole('alert')).toHaveTextContent(
      'The linked file was not found'
    )
  })

  it('shows what links to the diagram, and goes up to that node', async () => {
    mock.api.index.backlinks.mockResolvedValue(
      ok([
        {
          fileId: 'ctx',
          relPath: 'arch/context.ardiag',
          kind: 'ardiag',
          fileTitle: 'System context',
          nodeId: 'N4',
          nodeLabel: 'Payments'
        }
      ])
    )
    await renderEditor()
    expect(await within(panel()).findByText('System context')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Up to System context, Payments' }))
    const editor = useEditorStore.getState()
    const up = editor.tabs.find((t) => t.relPath === 'arch/context.ardiag')
    expect(editor.activeId).toBe(up?.id)
    expect(editor.pendingSelection[up!.id]).toEqual(['N4'])
    expect(mock.api.index.backlinks).toHaveBeenCalledWith('flows/phishing.ardiag')
  })

  it('offers the link in the node menu, and the next C4 level where there is none', async () => {
    mock.api.index.resolveFiles.mockResolvedValue(ok([RUNBOOK]))
    const store = await renderEditor(CONTEXT)
    const items = (id: string): string[] => {
      fireEvent.contextMenu(screen.getByTestId(`rf__node-${id}`), { clientX: 40, clientY: 40 })
      const menu = screen.getByRole('menu', { name: `Node ${id}` })
      const names = within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent ?? '')
      fireEvent.keyDown(menu, { key: 'Escape' })
      return names
    }
    expect(items('N2').slice(0, 2)).toEqual(['Create container diagram', 'Link to file…'])
    expect(items('N1')[0]).toBe('Link to file…')

    act(() => store.getState().updateNodeData('N2', { link: 'runbook' }, { commit: true }))
    await screen.findByRole('button', { name: 'Open Containment runbook' })
    expect(items('N2').slice(0, 3)).toEqual(['Open linked file', 'Change link…', 'Remove link'])
  })

  it('creates the container diagram of a C4 system, links it and opens it', async () => {
    mock.api.fs.createDiagram.mockResolvedValue(
      ok({ relPath: 'flows/payments-containers.ardiag', name: 'payments-containers.ardiag' })
    )
    const store = await renderEditor(CONTEXT)
    mock.api.fs.readDiagram.mockResolvedValue(ok({ ...CONTEXT, id: 'new-level' }))
    select(store, 'N2')
    fireEvent.click(within(panel()).getByRole('button', { name: 'Create container diagram' }))

    await waitFor(() => expect(linkOf(store, 'N2')).toBe('new-level'))
    const [folder, options] = mock.api.fs.createDiagram.mock.calls[0]
    expect(folder).toBe('flows')
    expect(options).toMatchObject({ type: 'c4-container', title: 'Payments containers' })
    expect(options.nodes?.map((n) => n.data?.label)).toEqual([
      'Payments',
      'New container',
      'Customer'
    ])
    expect(options.edges).toEqual([{ id: 'E1', source: 'N3', target: 'N2', label: 'Pays with' }])
    const editor = useEditorStore.getState()
    const opened = editor.tabs.find((t) => t.relPath === 'flows/payments-containers.ardiag')
    expect(editor.activeId).toBe(opened?.id)
    expect(editor.pendingSelection[opened!.id]).toEqual(['N2'])
  })
})
