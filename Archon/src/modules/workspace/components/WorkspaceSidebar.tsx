import { useMemo, type MouseEvent } from 'react'
import { ipcClient } from '@/core/ipc/ipc-client'
import { selectActivePath, useEditorStore, useUiStore, useWorkspaceStore } from '@/store'
import { useContextMenu } from '@/shared/components/ui'
import { copyText } from '@/shared/utils/copy-text'
import { shortcutLabel } from '@/shared/utils/platform'
import { usePlatform } from '@/shared/hooks/usePlatform'
import { cn } from '@/shared/utils/cn'
import { useFileActions } from '../hooks/useFileActions'
import { useTreeDrag } from '../hooks/useTreeDrag'
import { useTreeTransfer } from '../hooks/useTreeTransfer'
import { useWorkspaceActions, useWorkspaceTree } from '../hooks/useWorkspace'
import { flattenTree, type TreeRow } from '../utils/flatten-tree'
import { rootMenuItems, treeMenuItems, type TreeMenuActions } from '../utils/tree-menu-items'
import { folderOf } from '../utils/transfer-rules'
import { FileTree } from './FileTree'
import { InlineRename } from './InlineRename'
import { NewButtons } from './NewButtons'
import { RootDropZone } from './RootDropZone'
import { SidebarFooter } from './SidebarFooter'
import { SidebarTabs } from './SidebarTabs'
import { WorkspaceHeader } from './WorkspaceHeader'

export interface WorkspaceSidebarProps {
  onToggleInspector: () => void
  /** Opens the "New diagram" dialog. */
  onNewDiagram: () => void
  /** Exports a folder (`''`: the whole workspace) as an HTML viewer (plan 24). */
  onExportHtml: (folderRel: string) => void
}

/** Sidebar content: workspace header, Files/Diagrams, New, the tree and search. */
export function WorkspaceSidebar({
  onToggleInspector,
  onNewDiagram,
  onExportHtml
}: WorkspaceSidebarProps): React.JSX.Element | null {
  const workspace = useWorkspaceStore((s) => s.current)
  const expanded = useWorkspaceStore((s) => s.expanded)
  const targetFolder = useWorkspaceStore((s) => s.targetFolder)
  const sideTab = useWorkspaceStore((s) => s.sideTab)
  const query = useWorkspaceStore((s) => s.query)
  const renaming = useWorkspaceStore((s) => s.renaming)
  const clipboard = useWorkspaceStore((s) => s.clipboard)
  const store = useWorkspaceStore.getState()
  const activePath = useEditorStore(selectActivePath)
  const { openModal, closeOverlays } = useUiStore.getState()
  const actions = useWorkspaceActions()
  const files = useFileActions()
  const transfer = useTreeTransfer(files)
  const drag = useTreeDrag({
    onTransfer: transfer.transfer,
    onExpand: (relPath) => store.setExpanded(relPath, true)
  })
  const { tree, isLoading } = useWorkspaceTree()
  const contextMenu = useContextMenu()
  const platform = usePlatform()

  const rows = useMemo(
    () => (tree ? flattenTree(tree, { expanded, query, sideTab, activePath, targetFolder }) : []),
    [tree, expanded, query, sideTab, activePath, targetFolder]
  )

  if (!workspace) return null

  const activate = (row: TreeRow): void => {
    if (row.type === 'folder') {
      // A folder click both toggles it and makes it the "saves to" folder.
      store.toggleExpanded(row.entry.relPath)
      store.setTargetFolder(row.entry.relPath)
      return
    }
    useEditorStore.getState().openFile(row.entry.relPath, row.entry.kind)
    closeOverlays()
  }

  const requestDelete = (row: TreeRow): void => {
    store.setPendingDelete({
      relPath: row.entry.relPath,
      name: row.entry.name,
      isFolder: row.type === 'folder'
    })
    openModal('confirm-delete')
  }

  const inFolder = (folder: string, run: () => void): void => {
    store.setTargetFolder(folder)
    run()
  }
  const menuActions: TreeMenuActions = {
    open: activate,
    newDocument: (folder) => inFolder(folder, () => void files.newDocument()),
    newDiagram: (folder) => inFolder(folder, onNewDiagram),
    newFolder: (folder) => inFolder(folder, () => void files.newFolder()),
    cut: transfer.cut,
    copy: transfer.copy,
    paste: (folder) => void transfer.paste(folder),
    canPaste: clipboard !== null,
    duplicate: transfer.duplicate,
    rename: (row) => store.setRenaming(row.entry.relPath),
    reveal: (row) => {
      ipcClient.workspace
        .reveal(row.entry.relPath)
        .catch((error: Error) => useUiStore.getState().notify(error.message, 'error'))
    },
    copyPath: (row) => void copyText(row.entry.relPath, 'Path copied'),
    exportHtml: onExportHtml,
    remove: requestDelete,
    keys: (id) => shortcutLabel(platform, id)
  }

  /** Right click on the tree's empty space; rows open their own menu. */
  const openRootMenu = (event: MouseEvent<HTMLDivElement>): void => {
    if (event.target instanceof Element && event.target.closest('[role="treeitem"]')) return
    contextMenu.open(event, rootMenuItems(menuActions), workspace.rootName)
  }

  const renderName = (row: TreeRow): React.JSX.Element | undefined =>
    row.entry.relPath === renaming ? (
      <InlineRename
        initialName={row.type === 'folder' ? row.entry.name : row.entry.baseName}
        onSubmit={(name) => files.rename(row.entry.relPath, name)}
        onDone={() => store.setRenaming(null)}
      />
    ) : undefined

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WorkspaceHeader
        workspace={workspace}
        actions={actions}
        onExportHtml={() => onExportHtml('')}
      />
      <SidebarTabs value={sideTab} onChange={store.setSideTab} />
      {drag.source ? (
        <RootDropZone
          rootName={workspace.rootName}
          active={drag.overFolder === ''}
          {...drag.rootProps}
        />
      ) : (
        <NewButtons
          onNewDiagram={onNewDiagram}
          onNewDocument={() => void files.newDocument()}
          onNewFolder={() => void files.newFolder()}
        />
      )}
      {/* The empty space below the rows is the root: drops and right clicks there land in it. */}
      <div
        data-testid="tree-scroll"
        className={cn(
          'min-h-0 flex-1 overflow-auto rounded-sm px-1.5 pb-2',
          drag.overFolder === '' && 'shadow-[inset_0_0_0_1px_var(--accent)]'
        )}
        onContextMenu={openRootMenu}
        {...drag.rootProps}
      >
        {isLoading ? (
          <p className="px-2.5 py-5 text-center text-[12px] text-fg-subtle">Loading…</p>
        ) : (
          <FileTree
            rows={rows}
            query={query}
            onActivate={activate}
            onExpand={store.setExpanded}
            onRename={(row) => store.setRenaming(row.entry.relPath)}
            onDelete={requestDelete}
            renderName={renderName}
            drag={drag}
            cutPath={clipboard?.mode === 'cut' ? clipboard.relPath : null}
            onCut={transfer.cut}
            onCopy={transfer.copy}
            onPaste={(row) => void transfer.paste(folderOf(row))}
            onDuplicate={transfer.duplicate}
            onCancelClipboard={transfer.cancel}
            onContextMenu={(row, event) =>
              contextMenu.open(
                event,
                treeMenuItems(row, menuActions),
                row.type === 'folder' ? row.entry.name : row.entry.baseName
              )
            }
          />
        )}
      </div>
      <SidebarFooter
        query={query}
        onQueryChange={store.setQuery}
        onToggleInspector={onToggleInspector}
      />
      {contextMenu.element}
    </div>
  )
}
