import { useUiStore, useWorkspaceStore, type TreeClipboard } from '@/store'
import type { TreeRow } from '../utils/flatten-tree'
import {
  TRANSFER_PROBLEM_MESSAGE,
  transferProblem,
  type TransferMode,
  type TransferSource
} from '../utils/transfer-rules'
import type { FileActions } from './useFileActions'

export interface TreeTransfer {
  cut: (row: TreeRow) => void
  copy: (row: TreeRow) => void
  /** Into `folder` (`''`: the root): a cut entry moves, a copied one is copied. */
  paste: (folder: string) => Promise<void>
  duplicate: (row: TreeRow) => void
  /** Forgets a Cut / Copy; false when there was none. */
  cancel: () => boolean
  /** Moves or copies `source` into `folder` (a drop). */
  transfer: (source: TransferSource, folder: string, mode: TransferMode) => void
}

const sourceOf = (row: TreeRow): TransferSource => ({
  relPath: row.entry.relPath,
  isFolder: row.type === 'folder'
})

const shownName = (row: TreeRow): string =>
  row.type === 'folder' ? row.entry.name : row.entry.baseName

const setClipboard = (clipboard: TreeClipboard | null): void =>
  useWorkspaceStore.getState().setClipboard(clipboard)

const refuse = (problem: keyof typeof TRANSFER_PROBLEM_MESSAGE): void =>
  useUiStore.getState().notify(TRANSFER_PROBLEM_MESSAGE[problem], 'error')

/**
 * Cut / Copy / Paste / Duplicate of tree entries, and the drops of drag & drop.
 * The clipboard is the app's own (`workspace.store`), not the system one.
 */
export function useTreeTransfer(files: FileActions): TreeTransfer {
  const transfer: TreeTransfer['transfer'] = (source, folder, mode) => {
    const problem = transferProblem(source, folder, mode)
    if (problem) refuse(problem)
    else void (mode === 'move' ? files.move : files.copy)(source.relPath, folder)
  }

  const paste: TreeTransfer['paste'] = async (folder) => {
    const clipboard = useWorkspaceStore.getState().clipboard
    if (!clipboard) return
    if (clipboard.mode === 'copy') {
      transfer(clipboard, folder, 'copy')
      return
    }
    const problem = transferProblem(clipboard, folder, 'move')
    if (problem === 'already-there') {
      // Pasting a cut entry back where it is: nothing to do, as in a file manager.
      setClipboard(null)
    } else if (problem) {
      refuse(problem)
    } else if (await files.move(clipboard.relPath, folder)) {
      setClipboard(null)
    }
  }

  return {
    cut: (row) => setClipboard({ mode: 'cut', ...sourceOf(row) }),
    copy: (row) => {
      setClipboard({ mode: 'copy', ...sourceOf(row) })
      useUiStore.getState().notify(`${shownName(row)} copied: paste it into a folder`)
    },
    paste,
    duplicate: (row) => void files.duplicate(row.entry.relPath),
    cancel: () => {
      if (!useWorkspaceStore.getState().clipboard) return false
      setClipboard(null)
      return true
    },
    transfer
  }
}
