import type { ShortcutId } from '@/core/constants/shortcuts'
import type { ContextMenuEntry } from '@/shared/components/ui'
import type { TreeRow } from './flatten-tree'
import { folderOf } from './transfer-rules'

export interface TreeMenuActions {
  open: (row: TreeRow) => void
  /** In the row's folder: it becomes the target first. */
  newDocument: (folder: string) => void
  newDiagram: (folder: string) => void
  newFolder: (folder: string) => void
  cut: (row: TreeRow) => void
  copy: (row: TreeRow) => void
  /** Puts what was cut or copied into `folder` (`''`: the root). */
  paste: (folder: string) => void
  /** Something was cut or copied. */
  canPaste: boolean
  duplicate: (row: TreeRow) => void
  rename: (row: TreeRow) => void
  reveal: (row: TreeRow) => void
  copyPath: (row: TreeRow) => void
  /** The folder as an HTML viewer (plan 24). */
  exportHtml: (folder: string) => void
  remove: (row: TreeRow) => void
  /** A registry shortcut as shown. */
  keys: (id: ShortcutId) => string
}

function pasteItem(folder: string, actions: TreeMenuActions): ContextMenuEntry {
  return {
    label: 'Paste',
    suffix: actions.keys('tree.paste'),
    disabled: !actions.canPaste,
    title: actions.canPaste ? undefined : 'Cut or copy something first',
    onSelect: () => actions.paste(folder)
  }
}

function newItems(folder: string, actions: TreeMenuActions): ContextMenuEntry[] {
  return [
    { label: 'New document', icon: 'file', onSelect: () => actions.newDocument(folder) },
    { label: 'New diagram…', icon: 'flow', onSelect: () => actions.newDiagram(folder) },
    { label: 'New folder', icon: 'folder', onSelect: () => actions.newFolder(folder) }
  ]
}

/**
 * The right-click menu of a tree row: create inside (folders), cut / copy /
 * paste / duplicate, rename, reveal, copy the path, delete.
 */
export function treeMenuItems(row: TreeRow, actions: TreeMenuActions): ContextMenuEntry[] {
  const folder = row.entry.relPath
  const top: ContextMenuEntry[] =
    row.type === 'folder'
      ? newItems(folder, actions)
      : [
          {
            label: 'Open',
            icon: row.entry.kind === 'ardiag' ? 'flow' : 'file',
            onSelect: () => actions.open(row)
          }
        ]
  return [
    ...top,
    { type: 'separator' },
    { label: 'Cut', suffix: actions.keys('tree.cut'), onSelect: () => actions.cut(row) },
    { label: 'Copy', suffix: actions.keys('tree.copy'), onSelect: () => actions.copy(row) },
    pasteItem(folderOf(row), actions),
    {
      label: 'Duplicate',
      suffix: actions.keys('tree.duplicate'),
      onSelect: () => actions.duplicate(row)
    },
    { type: 'separator' },
    { label: 'Rename', suffix: actions.keys('tree.rename'), onSelect: () => actions.rename(row) },
    { label: 'Reveal in file manager', onSelect: () => actions.reveal(row) },
    { label: 'Copy relative path', onSelect: () => actions.copyPath(row) },
    ...(row.type === 'folder'
      ? [{ label: 'Export folder as HTML…', onSelect: () => actions.exportHtml(folder) }]
      : []),
    { type: 'separator' },
    {
      label: 'Delete',
      icon: 'trash',
      danger: true,
      suffix: actions.keys('tree.delete'),
      onSelect: () => actions.remove(row)
    }
  ]
}

/** The right-click menu of the tree's empty space: create and paste in the root. */
export function rootMenuItems(actions: TreeMenuActions): ContextMenuEntry[] {
  return [...newItems('', actions), { type: 'separator' }, pasteItem('', actions)]
}
