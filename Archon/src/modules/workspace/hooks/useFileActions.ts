import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { EntryRef } from '@/core/types'
import { fileKindFromPath } from '@/core/constants/file-extensions'
import { saveTab } from '@/core/editor/save-registry'
import { ipcClient } from '@/core/ipc/ipc-client'
import { baseName, isSameOrInside, parentPath } from '@/core/utils/rel-path'
import { useEditorStore, useUiStore, useWorkspaceStore } from '@/store'
import { treeQueryKey } from './useWorkspace'

export interface FileActions {
  newDocument: () => Promise<void>
  newFolder: () => Promise<void>
  /** Rejects with the `IpcError`, so an inline editor can show it. */
  rename: (relPath: string, newName: string) => Promise<EntryRef>
  /** These three confirm or report with a toast; `null` when it failed. */
  move: (relPath: string, targetFolderRel: string) => Promise<EntryRef | null>
  copy: (relPath: string, targetFolderRel: string) => Promise<EntryRef | null>
  /** A copy next to the original (`<name> copy`). */
  duplicate: (relPath: string) => Promise<EntryRef | null>
  remove: (relPath: string) => Promise<void>
}

/** `Playbooks/` for a file in Playbooks, `<root folder>/` at the top level. */
function folderLabel(relPath: string): string {
  const parent = parentPath(relPath)
  return `${parent || (useWorkspaceStore.getState().current?.rootName ?? '')}/`
}

/** The name as the tree shows it: files without their extension. */
function shownName(name: string): string {
  return fileKindFromPath(name) ? name.slice(0, name.lastIndexOf('.')) : name
}

/**
 * Writes the pending edits of open files at or under `relPath` before it moves:
 * an autosave that ran afterwards would write to the old path.
 */
async function saveTabsUnder(relPath: string): Promise<void> {
  const dirty = useEditorStore
    .getState()
    .tabs.filter((tab) => tab.dirty && isSameOrInside(tab.relPath, relPath))
  for (const tab of dirty) {
    if (!(await saveTab(tab.id))) throw new Error(`Could not save “${tab.title}” first`)
  }
}

/**
 * File operations as the tree uses them: each one refreshes the tree, keeps
 * expansion, target folder and the open file in step, and confirms with a toast.
 */
export function useFileActions(): FileActions {
  const queryClient = useQueryClient()

  const refreshTree = useCallback(async () => {
    const id = useWorkspaceStore.getState().current?.id
    if (id) await queryClient.invalidateQueries({ queryKey: treeQueryKey(id) })
  }, [queryClient])

  /** Runs a create in the target folder, which is expanded so the result shows. */
  const createInTarget = useCallback(
    async (create: (folder: string) => Promise<EntryRef>): Promise<EntryRef | null> => {
      const { targetFolder, setExpanded } = useWorkspaceStore.getState()
      const { notify } = useUiStore.getState()
      try {
        const created = await create(targetFolder)
        if (targetFolder) setExpanded(targetFolder, true)
        await refreshTree()
        return created
      } catch (error) {
        notify((error as Error).message, 'error')
        return null
      }
    },
    [refreshTree]
  )

  const newDocument = useCallback(async () => {
    const created = await createInTarget((folder) => ipcClient.fs.createDocument(folder))
    if (!created) return
    useEditorStore.getState().openFile(created.relPath, 'ardoc')
    useUiStore.getState().notify(`Document created in ${folderLabel(created.relPath)}`)
  }, [createInTarget])

  const newFolder = useCallback(async () => {
    const created = await createInTarget((folder) => ipcClient.fs.createFolder(folder))
    if (!created) return
    const workspace = useWorkspaceStore.getState()
    // The new folder becomes where the next files go, and its name is ready to type.
    workspace.setExpanded(created.relPath, true)
    workspace.setTargetFolder(created.relPath)
    workspace.setRenaming(created.relPath)
    useUiStore.getState().notify('Folder created')
  }, [createInTarget])

  const relocate = useCallback(
    async (relPath: string, run: () => Promise<EntryRef>): Promise<EntryRef> => {
      await saveTabsUnder(relPath)
      const moved = await run()
      useWorkspaceStore.getState().remapPaths(relPath, moved.relPath)
      useEditorStore.getState().renameTabPath(relPath, moved.relPath)
      await refreshTree()
      return moved
    },
    [refreshTree]
  )

  const rename = useCallback(
    (relPath: string, newName: string) =>
      relocate(relPath, () => ipcClient.fs.rename(relPath, newName)),
    [relocate]
  )

  /** Runs a move or copy into `target`, which is expanded so the result shows. */
  const transfer = useCallback(
    async (
      target: string,
      run: () => Promise<EntryRef>,
      done: (result: EntryRef) => string
    ): Promise<EntryRef | null> => {
      const { notify } = useUiStore.getState()
      try {
        const result = await run()
        if (target) useWorkspaceStore.getState().setExpanded(target, true)
        notify(done(result))
        return result
      } catch (error) {
        notify((error as Error).message, 'error')
        return null
      }
    },
    []
  )

  const move = useCallback(
    (relPath: string, target: string) =>
      transfer(
        target,
        () => relocate(relPath, () => ipcClient.fs.move(relPath, target)),
        (moved) => `Moved to ${folderLabel(moved.relPath)}`
      ),
    [relocate, transfer]
  )

  const copy = useCallback(
    (relPath: string, target: string) =>
      transfer(
        target,
        async () => {
          const copied = await ipcClient.fs.copy(relPath, target)
          await refreshTree()
          return copied
        },
        (copied) =>
          parentPath(relPath) === target
            ? `Duplicated as ${shownName(copied.name)}`
            : `Copied to ${folderLabel(copied.relPath)}`
      ),
    [refreshTree, transfer]
  )

  const duplicate = useCallback((relPath: string) => copy(relPath, parentPath(relPath)), [copy])

  const remove = useCallback(
    async (relPath: string) => {
      const { notify } = useUiStore.getState()
      try {
        await ipcClient.fs.delete(relPath)
      } catch (error) {
        notify((error as Error).message, 'error')
        return
      }
      useWorkspaceStore.getState().forgetPaths(relPath, parentPath(relPath))
      useEditorStore.getState().closeByPath(relPath)
      await refreshTree()
      notify(`${baseName(relPath)} moved to trash`)
    },
    [refreshTree]
  )

  return { newDocument, newFolder, rename, move, copy, duplicate, remove }
}
