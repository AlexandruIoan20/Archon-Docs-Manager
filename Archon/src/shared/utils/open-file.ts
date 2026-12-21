import type { FileKind } from '@/core/types'
import { useEditorStore } from '@/store'

export interface FileTarget {
  relPath: string
  kind: FileKind
}

/**
 * Opens a file in its tab (or brings the tab forward). With `nodeId`, the
 * diagram opens with that node selected and centred: the diagram editor takes
 * both over from `editor.store`.
 */
export function openFileAt(target: FileTarget, nodeId: string | null = null): void {
  const editor = useEditorStore.getState()
  const tabId = editor.openFile(target.relPath, target.kind)
  if (nodeId !== null && target.kind === 'ardiag') {
    editor.setPendingSelection(tabId, [nodeId])
    editor.setPendingFocus(tabId, nodeId)
  }
}
