import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react'
import { registerSaveHandler } from '@/core/editor/save-registry'
import {
  selectActivePath,
  selectActiveTab,
  useEditorStore,
  useUiStore,
  useWorkspaceStore
} from '@/store'
import { ModalHost } from '@/shared/components/layout/ModalHost'
import { createArchonApiMock, type ArchonApiMock } from '@/test/archon-api-mock'
import { queryWrapper } from '@/test/render-with-query'
import { SAMPLE_TREE } from '@/test/sample-tree'
import { SAMPLE_WORKSPACE, fail, ok } from '@/test/workspace-api-mock'
import { ConfirmDeleteModal } from '../ConfirmDeleteModal'
import { WorkspaceSidebar } from '../WorkspaceSidebar'

const initial = {
  ui: useUiStore.getState(),
  workspace: useWorkspaceStore.getState(),
  editor: useEditorStore.getState()
}

const row = (name: string): HTMLElement => screen.getByRole('treeitem', { name })

/** jsdom has no DataTransfer: a plain object stands in for it. */
const dataTransfer = (): { setData: () => void; dropEffect: string; effectAllowed: string } => ({
  setData: vi.fn(),
  dropEffect: 'none',
  effectAllowed: 'all'
})

/** Fires a drag event; jsdom's drag events carry no modifier keys, so `ctrlKey` is set by hand. */
const drag = (
  type: 'dragStart' | 'dragOver' | 'drop' | 'dragEnd',
  target: HTMLElement,
  { ctrlKey = false } = {}
): boolean => {
  const event = createEvent[type](target, { dataTransfer: dataTransfer() })
  Object.defineProperty(event, 'ctrlKey', { value: ctrlKey })
  return fireEvent(target, event)
}

/** Drags `from` onto `to`; returns whether the drop was accepted (dragover prevented). */
const dragOnto = (from: HTMLElement, to: HTMLElement, options?: { ctrlKey?: boolean }): boolean => {
  drag('dragStart', from)
  const accepted = !drag('dragOver', to, options)
  drag('drop', to, options)
  drag('dragEnd', from)
  return accepted
}
const queryRow = (name: string): HTMLElement | null => screen.queryByRole('treeitem', { name })

describe('WorkspaceSidebar', () => {
  let mock: ArchonApiMock
  const onToggleInspector = vi.fn()
  const onExportHtml = vi.fn()
  const onNewDiagram = vi.fn()

  beforeEach(async () => {
    useUiStore.setState(initial.ui, true)
    useWorkspaceStore.setState(initial.workspace, true)
    useEditorStore.setState(initial.editor, true)
    useWorkspaceStore.getState().setCurrent(SAMPLE_WORKSPACE)
    mock = createArchonApiMock({ tree: SAMPLE_TREE })
    window.archon = mock.api
    render(
      <>
        <WorkspaceSidebar
          onToggleInspector={onToggleInspector}
          onNewDiagram={onNewDiagram}
          onExportHtml={onExportHtml}
        />
        <ModalHost modals={{ 'confirm-delete': ConfirmDeleteModal }} />
      </>,
      { wrapper: queryWrapper() }
    )
    await screen.findByRole('tree')
  })

  afterEach(() => {
    delete window.archon
    onToggleInspector.mockReset()
    onExportHtml.mockReset()
    onNewDiagram.mockReset()
  })

  it('shows the workspace name and top-level entries with recursive counts', () => {
    expect(screen.getByRole('button', { name: /Workspace SecOps Core/ })).toBeInTheDocument()
    expect(row('Playbooks')).toHaveTextContent('3')
    expect(row('incident-policy')).toBeInTheDocument()
    expect(queryRow('Phishing')).not.toBeInTheDocument()
  })

  it('toggles a folder on click and makes it the target folder', () => {
    fireEvent.click(row('Playbooks'))
    expect(row('Playbooks')).toHaveAttribute('aria-expanded', 'true')
    expect(row('Playbooks')).toHaveAttribute('aria-selected', 'true')
    expect(row('Phishing')).toHaveAttribute('aria-level', '2')
    expect(useWorkspaceStore.getState().targetFolder).toBe('Playbooks')

    fireEvent.click(row('Playbooks'))
    expect(row('Playbooks')).toHaveAttribute('aria-expanded', 'false')
    expect(queryRow('Phishing')).not.toBeInTheDocument()
  })

  it('opens a file on click', () => {
    fireEvent.click(row('incident-policy'))
    expect(selectActiveTab(useEditorStore.getState())).toMatchObject({
      relPath: 'incident-policy.ardoc',
      kind: 'ardoc'
    })
    expect(row('incident-policy')).toHaveAttribute('aria-selected', 'true')
  })

  it('draws one guide line per level', () => {
    fireEvent.click(row('Playbooks'))
    fireEvent.click(row('Phishing'))
    expect(within(row('phishing-triage')).getAllByTestId('tree-guide')).toHaveLength(2)
    expect(within(row('Playbooks')).queryAllByTestId('tree-guide')).toHaveLength(0)
  })

  it('shows only diagrams on the Diagrams tab', () => {
    fireEvent.click(screen.getByRole('tab', { name: 'Diagrams' }))
    expect(queryRow('incident-policy')).not.toBeInTheDocument()
    expect(row('Playbooks')).toHaveTextContent('2')
    expect(row('Runbooks')).toHaveTextContent('0')
  })

  it('filters by search and says when nothing matches', () => {
    const search = screen.getByRole('searchbox', { name: 'Search files' })
    fireEvent.change(search, { target: { value: 'triage' } })
    expect(row('phishing-triage')).toBeInTheDocument()
    expect(queryRow('Runbooks')).not.toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('No files match “zzz”')).toBeInTheDocument()
  })

  it('moves through the tree with the keyboard', () => {
    act(() => row('Architecture').focus())
    fireEvent.keyDown(row('Architecture'), { key: 'ArrowDown' })
    expect(row('Playbooks')).toHaveFocus()

    fireEvent.keyDown(row('Playbooks'), { key: 'ArrowRight' })
    expect(row('Playbooks')).toHaveAttribute('aria-expanded', 'true')
    fireEvent.keyDown(row('Playbooks'), { key: 'ArrowRight' })
    expect(row('Phishing')).toHaveFocus()

    fireEvent.keyDown(row('Phishing'), { key: 'ArrowLeft' })
    expect(row('Playbooks')).toHaveFocus()
    fireEvent.keyDown(row('Playbooks'), { key: 'ArrowLeft' })
    expect(row('Playbooks')).toHaveAttribute('aria-expanded', 'false')

    fireEvent.keyDown(row('Playbooks'), { key: 'End' })
    expect(row('incident-policy')).toHaveFocus()
    fireEvent.keyDown(row('incident-policy'), { key: 'Enter' })
    expect(selectActivePath(useEditorStore.getState())).toBe('incident-policy.ardoc')
    fireEvent.keyDown(row('incident-policy'), { key: 'Home' })
    expect(row('Architecture')).toHaveFocus()
  })

  it('keeps a single tab stop in the tree', () => {
    const tabbable = screen.getAllByRole('treeitem').filter((item) => item.tabIndex === 0)
    expect(tabbable).toHaveLength(1)
  })

  it('toggles the inspector from the footer', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Toggle properties' }))
    expect(onToggleInspector).toHaveBeenCalledOnce()
  })

  it('shows the three New buttons in a row and opens the New diagram dialog', () => {
    const names = ['New diagram…', 'New document', 'New folder']
    const buttons = names.map((name) => screen.getByRole('button', { name }))
    expect(new Set(buttons.map((button) => button.parentElement)).size).toBe(1)
    fireEvent.click(buttons[0])
    expect(onNewDiagram).toHaveBeenCalledOnce()
  })

  it('creates a document in the target folder and opens it', async () => {
    fireEvent.click(row('Runbooks'))
    fireEvent.click(screen.getByRole('button', { name: 'New document' }))

    await waitFor(() =>
      expect(selectActivePath(useEditorStore.getState())).toBe('Runbooks/untitled-1.ardoc')
    )
    expect(mock.api.fs.createDocument).toHaveBeenCalledWith('Runbooks', undefined)
    expect(useUiStore.getState().toast?.message).toBe('Document created in Runbooks/')
  })

  it('creates a folder, renames it inline and makes it the new target', async () => {
    fireEvent.click(screen.getByRole('button', { name: 'New folder' }))
    await waitFor(() => expect(useWorkspaceStore.getState().renaming).toBe('new-folder-1'))
    expect(useWorkspaceStore.getState().targetFolder).toBe('new-folder-1')
    expect(useUiStore.getState().toast?.message).toBe('Folder created')

    // The fake tree does not contain the folder, so the rename runs on an existing row.
    act(() => useWorkspaceStore.getState().setRenaming('Runbooks'))
    const input = screen.getByRole('textbox', { name: 'New name' })
    fireEvent.change(input, { target: { value: 'bad/name' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('alert')).toHaveTextContent('cannot contain')
    expect(mock.api.fs.rename).not.toHaveBeenCalled()

    fireEvent.change(input, { target: { value: 'Operations' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(mock.api.fs.rename).toHaveBeenCalledWith('Runbooks', 'Operations'))
    await waitFor(() => expect(useWorkspaceStore.getState().renaming).toBeNull())
  })

  it('shows a rename error from main inline', async () => {
    mock.api.fs.rename.mockResolvedValueOnce(fail('ALREADY_EXISTS', '“Runbooks” already exists'))
    act(() => useWorkspaceStore.getState().setRenaming('Playbooks'))
    const input = screen.getByRole('textbox', { name: 'New name' })
    fireEvent.change(input, { target: { value: 'Runbooks' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists')
  })

  it('cancels a rename with Escape', () => {
    fireEvent.doubleClick(row('Runbooks'))
    const input = screen.getByRole('textbox', { name: 'New name' })
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: 'New name' })).not.toBeInTheDocument()
    expect(mock.api.fs.rename).not.toHaveBeenCalled()
  })

  it('asks before moving an entry to the trash', async () => {
    fireEvent.click(row('Runbooks'))
    fireEvent.click(row('on-call'))
    fireEvent.keyDown(row('Runbooks'), { key: 'Delete' })

    const dialog = await screen.findByRole('dialog', { name: 'Move “Runbooks” to the trash?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(mock.api.fs.delete).not.toHaveBeenCalled()

    fireEvent.keyDown(row('Runbooks'), { key: 'Delete' })
    fireEvent.click(await screen.findByRole('button', { name: 'Move to trash' }))
    await waitFor(() => expect(mock.api.fs.delete).toHaveBeenCalledWith('Runbooks'))
    await waitFor(() => expect(selectActivePath(useEditorStore.getState())).toBeNull())
    expect(useWorkspaceStore.getState().targetFolder).toBe('')
    expect(useUiStore.getState().toast?.message).toBe('Runbooks moved to trash')
  })

  describe('context menu', () => {
    const menuFor = (name: string): HTMLElement => {
      fireEvent.contextMenu(row(name), { clientX: 40, clientY: 80 })
      return screen.getByRole('menu', { name })
    }

    it('offers creating inside a folder, in that folder', async () => {
      const menu = menuFor('Runbooks')
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent)
      ).toEqual([
        'New document',
        'New diagram…',
        'New folder',
        'CutCtrl+X',
        'CopyCtrl+C',
        'PasteCtrl+V',
        'DuplicateCtrl+D',
        'RenameF2',
        'Reveal in file manager',
        'Copy relative path',
        'Export folder as HTML…',
        'DeleteDel'
      ])
      fireEvent.click(within(menu).getByRole('menuitem', { name: /New document/ }))
      await waitFor(() =>
        expect(mock.api.fs.createDocument).toHaveBeenCalledWith('Runbooks', undefined)
      )
      expect(useWorkspaceStore.getState().targetFolder).toBe('Runbooks')
    })

    it('renames and deletes through the menu', () => {
      fireEvent.click(within(menuFor('Runbooks')).getByRole('menuitem', { name: /Rename/ }))
      expect(useWorkspaceStore.getState().renaming).toBe('Runbooks')
      act(() => useWorkspaceStore.getState().setRenaming(null))

      fireEvent.click(within(menuFor('incident-policy')).getByRole('menuitem', { name: /Delete/ }))
      expect(useUiStore.getState().activeModal).toBe('confirm-delete')
      expect(useWorkspaceStore.getState().pendingDelete?.relPath).toBe('incident-policy.ardoc')
    })

    it('copies the relative path and reveals in the file manager', async () => {
      const writeText = vi.fn(() => Promise.resolve())
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
      fireEvent.click(
        within(menuFor('incident-policy')).getByRole('menuitem', { name: /Copy relative path/ })
      )
      await waitFor(() => expect(writeText).toHaveBeenCalledWith('incident-policy.ardoc'))
      expect(useUiStore.getState().toast?.message).toBe('Path copied')

      fireEvent.click(within(menuFor('Runbooks')).getByRole('menuitem', { name: /Reveal/ }))
      expect(mock.api.workspace.reveal).toHaveBeenCalledWith('Runbooks')
    })

    it('exports a folder as HTML, and offers it on folders only', () => {
      fireEvent.click(
        within(menuFor('Runbooks')).getByRole('menuitem', { name: 'Export folder as HTML…' })
      )
      expect(onExportHtml).toHaveBeenCalledWith('Runbooks')
      const fileMenu = menuFor('incident-policy')
      expect(within(fileMenu).queryByRole('menuitem', { name: /Export/ })).not.toBeInTheDocument()
    })

    it('opens a file from its menu and closes with Escape', () => {
      const menu = menuFor('incident-policy')
      expect(within(menu).getByRole('menuitem', { name: 'Open' })).toHaveFocus()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()

      fireEvent.click(within(menuFor('incident-policy')).getByRole('menuitem', { name: 'Open' }))
      expect(selectActivePath(useEditorStore.getState())).toBe('incident-policy.ardoc')
    })
  })
  describe('move and copy (plan 26)', () => {
    const toast = (): string | undefined => useUiStore.getState().toast?.message
    const key = (target: HTMLElement, letter: string): void => {
      target.focus()
      fireEvent.keyDown(target, { key: letter, ctrlKey: true })
    }

    it('moves a file dropped on a folder into it', async () => {
      expect(dragOnto(row('incident-policy'), row('Runbooks'))).toBe(true)
      await waitFor(() =>
        expect(mock.api.fs.move).toHaveBeenCalledWith('incident-policy.ardoc', 'Runbooks')
      )
      await waitFor(() => expect(toast()).toBe('Moved to Runbooks/'))
      expect(useWorkspaceStore.getState().expanded.Runbooks).toBe(true)
    })

    it('moves into the folder of the file it was dropped on', async () => {
      fireEvent.click(row('Runbooks'))
      dragOnto(row('incident-policy'), row('on-call'))
      await waitFor(() =>
        expect(mock.api.fs.move).toHaveBeenCalledWith('incident-policy.ardoc', 'Runbooks')
      )
    })

    it('swaps the New buttons for a root drop zone while dragging, and moves out of folders', async () => {
      fireEvent.click(row('Runbooks'))
      expect(screen.queryByTestId('root-drop-zone')).not.toBeInTheDocument()
      drag('dragStart', row('on-call'))
      // The page changes a tick after dragstart (Chromium may cancel a drag otherwise).
      const zone = await screen.findByTestId('root-drop-zone')
      expect(zone).toHaveTextContent('Drop into secops-core/')
      expect(screen.queryByRole('button', { name: 'New document' })).not.toBeInTheDocument()

      expect(drag('dragOver', zone)).toBe(false)
      drag('drop', zone)
      await waitFor(() =>
        expect(mock.api.fs.move).toHaveBeenCalledWith('Runbooks/on-call.ardoc', '')
      )
      expect(screen.queryByTestId('root-drop-zone')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'New document' })).toBeInTheDocument()
    })

    it('takes drops on the empty space below the rows as the root', async () => {
      fireEvent.click(row('Runbooks'))
      dragOnto(row('on-call'), screen.getByTestId('tree-scroll'))
      await waitFor(() =>
        expect(mock.api.fs.move).toHaveBeenCalledWith('Runbooks/on-call.ardoc', '')
      )
    })

    it('refuses a folder into its own subfolder, and an entry into its own folder', () => {
      fireEvent.click(row('Playbooks'))
      expect(dragOnto(row('Playbooks'), row('Phishing'))).toBe(false)
      expect(dragOnto(row('Phishing'), row('Playbooks'))).toBe(false)
      expect(dragOnto(row('incident-policy'), screen.getByTestId('tree-scroll'))).toBe(false)
      expect(mock.api.fs.move).not.toHaveBeenCalled()
    })

    it('copies instead of moving with Ctrl held at the drop', async () => {
      expect(dragOnto(row('incident-policy'), row('Runbooks'), { ctrlKey: true })).toBe(true)
      await waitFor(() =>
        expect(mock.api.fs.copy).toHaveBeenCalledWith('incident-policy.ardoc', 'Runbooks')
      )
      expect(mock.api.fs.move).not.toHaveBeenCalled()
      await waitFor(() => expect(toast()).toBe('Copied to Runbooks/'))
    })

    it('highlights the folder a drop would land in and fades the dragged row', async () => {
      drag('dragStart', row('incident-policy'))
      drag('dragOver', row('Runbooks'))
      expect(row('Runbooks')).toHaveClass('bg-accent-soft')
      await waitFor(() => expect(row('incident-policy')).toHaveClass('opacity-50'))
      drag('dragEnd', row('incident-policy'))
      expect(row('Runbooks')).not.toHaveClass('bg-accent-soft')
      expect(row('incident-policy')).not.toHaveClass('opacity-50')
    })

    it('opens a closed folder held under the pointer', async () => {
      drag('dragStart', row('incident-policy'))
      drag('dragOver', row('Playbooks'))
      expect(row('Playbooks')).toHaveAttribute('aria-expanded', 'false')
      await waitFor(() => expect(row('Playbooks')).toHaveAttribute('aria-expanded', 'true'))
      drag('dragEnd', row('incident-policy'))
    })

    it('cuts and pastes with the keyboard, fading the cut row until then', async () => {
      key(row('incident-policy'), 'x')
      expect(useWorkspaceStore.getState().clipboard).toEqual({
        mode: 'cut',
        relPath: 'incident-policy.ardoc',
        isFolder: false
      })
      expect(row('incident-policy')).toHaveClass('opacity-50')

      key(row('Runbooks'), 'v')
      await waitFor(() =>
        expect(mock.api.fs.move).toHaveBeenCalledWith('incident-policy.ardoc', 'Runbooks')
      )
      await waitFor(() => expect(useWorkspaceStore.getState().clipboard).toBeNull())
    })

    it('cancels a cut with Escape, and pasting it back in place does nothing', () => {
      key(row('incident-policy'), 'x')
      fireEvent.keyDown(row('incident-policy'), { key: 'Escape' })
      expect(useWorkspaceStore.getState().clipboard).toBeNull()

      key(row('incident-policy'), 'x')
      key(row('incident-policy'), 'v')
      expect(useWorkspaceStore.getState().clipboard).toBeNull()
      expect(mock.api.fs.move).not.toHaveBeenCalled()
    })

    it('keeps the cut when the move fails, and says why', async () => {
      mock.api.fs.move.mockResolvedValueOnce(fail('ALREADY_EXISTS', '“x” already exists there'))
      key(row('incident-policy'), 'x')
      key(row('Runbooks'), 'v')
      await waitFor(() => expect(toast()).toBe('“x” already exists there'))
      expect(useWorkspaceStore.getState().clipboard?.relPath).toBe('incident-policy.ardoc')
    })

    it('copies and pastes through the menu, and the copy can be pasted again', async () => {
      const menuFor = (name: string): HTMLElement => {
        fireEvent.contextMenu(row(name), { clientX: 40, clientY: 80 })
        return screen.getByRole('menu', { name })
      }
      const paste = within(menuFor('Runbooks')).getByRole('menuitem', { name: /Paste/ })
      expect(paste).toBeDisabled()
      fireEvent.keyDown(document, { key: 'Escape' })

      fireEvent.click(
        within(menuFor('incident-policy')).getByRole('menuitem', { name: /^CopyCtrl/ })
      )
      expect(toast()).toBe('incident-policy copied: paste it into a folder')
      fireEvent.click(within(menuFor('Runbooks')).getByRole('menuitem', { name: /Paste/ }))
      await waitFor(() =>
        expect(mock.api.fs.copy).toHaveBeenCalledWith('incident-policy.ardoc', 'Runbooks')
      )
      expect(useWorkspaceStore.getState().clipboard?.mode).toBe('copy')
    })

    it('duplicates next to the original', async () => {
      key(row('incident-policy'), 'd')
      await waitFor(() =>
        expect(mock.api.fs.copy).toHaveBeenCalledWith('incident-policy.ardoc', '')
      )
      await waitFor(() => expect(toast()).toBe('Duplicated as incident-policy copy'))
    })

    it('offers creating and pasting in the root on the empty space', async () => {
      fireEvent.click(row('Runbooks'))
      key(row('on-call'), 'x')
      fireEvent.contextMenu(screen.getByTestId('tree-scroll'), { clientX: 40, clientY: 400 })
      const menu = screen.getByRole('menu', { name: 'secops-core' })
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent)
      ).toEqual(['New document', 'New diagram…', 'New folder', 'PasteCtrl+V'])
      fireEvent.click(within(menu).getByRole('menuitem', { name: /Paste/ }))
      await waitFor(() =>
        expect(mock.api.fs.move).toHaveBeenCalledWith('Runbooks/on-call.ardoc', '')
      )
    })

    it('saves an open file with pending edits first, and its tab follows the move', async () => {
      fireEvent.click(row('incident-policy'))
      const tab = selectActiveTab(useEditorStore.getState())
      if (!tab) throw new Error('no tab')
      const order: string[] = []
      const save = vi.fn(() => {
        order.push('save')
        return Promise.resolve(true)
      })
      const unregister = registerSaveHandler(tab.id, save)
      mock.api.fs.move.mockImplementationOnce((relPath: string, target: string) => {
        order.push('move')
        return Promise.resolve(ok({ relPath: `${target}/${relPath}`, name: relPath }))
      })
      act(() => useEditorStore.getState().setDirty(tab.id, true))

      dragOnto(row('incident-policy'), row('Runbooks'))
      await waitFor(() =>
        expect(selectActivePath(useEditorStore.getState())).toBe('Runbooks/incident-policy.ardoc')
      )
      expect(order).toEqual(['save', 'move'])
      unregister()
    })
  })
})
