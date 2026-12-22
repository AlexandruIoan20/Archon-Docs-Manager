import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import type { TreeRow } from '../utils/flatten-tree'
import {
  folderOf,
  transferProblem,
  type TransferMode,
  type TransferSource
} from '../utils/transfer-rules'

/** Our own drag type: editors ignore it, so a row dropped on a document inserts nothing. */
export const TREE_DRAG_TYPE = 'application/x-archon-entry'

/** Hovering a closed folder this long while dragging opens it. */
export const DRAG_EXPAND_DELAY_MS = 600

export interface DropZoneProps {
  onDragOver: (event: DragEvent<HTMLElement>) => void
  onDragLeave: (event: DragEvent<HTMLElement>) => void
  onDrop: (event: DragEvent<HTMLElement>) => void
}

export interface RowDragProps extends DropZoneProps {
  draggable: true
  onDragStart: (event: DragEvent<HTMLElement>) => void
  onDragEnd: () => void
}

export interface TreeDrag {
  /** The entry being dragged, or `null`. */
  source: TransferSource | null
  /** The folder a drop would land in right now (`''`: the root), or `null`. */
  overFolder: string | null
  /** For a tree row: drags it, and takes drops into its folder. */
  rowProps: (row: TreeRow) => RowDragProps
  /** For the root zones (the strip, the empty space): drops land in the root. */
  rootProps: DropZoneProps
}

export interface TreeDragOptions {
  onTransfer: (source: TransferSource, folder: string, mode: TransferMode) => void
  onExpand: (relPath: string) => void
}

/** Ctrl (Windows, Linux) or Alt/Option (macOS) held at the drop copies instead of moving. */
const modeOf = (event: DragEvent): TransferMode => (event.ctrlKey || event.altKey ? 'copy' : 'move')

/**
 * Drag & drop inside the file tree (HTML5 DnD). A drop on a folder lands in
 * it, on a file in that file's folder, on a root zone in the root. Places
 * where the entry cannot go do not accept the drop, so the cursor says so.
 */
export function useTreeDrag({ onTransfer, onExpand }: TreeDragOptions): TreeDrag {
  /** What the handlers read: set at once on dragstart. */
  const sourceRef = useRef<TransferSource | null>(null)
  /** What the page shows: follows a tick later (see `onDragStart`). */
  const [source, setSource] = useState<TransferSource | null>(null)
  const [overFolder, setOverFolder] = useState<string | null>(null)
  const showTimer = useRef<number | null>(null)
  const expandTimer = useRef<{ relPath: string; id: number } | null>(null)

  const cancelExpand = useCallback(() => {
    if (expandTimer.current) window.clearTimeout(expandTimer.current.id)
    expandTimer.current = null
  }, [])

  const cancelShow = useCallback(() => {
    if (showTimer.current !== null) window.clearTimeout(showTimer.current)
    showTimer.current = null
  }, [])

  useEffect(
    () => () => {
      cancelExpand()
      cancelShow()
    },
    [cancelExpand, cancelShow]
  )

  const scheduleExpand = (relPath: string | null): void => {
    if (expandTimer.current?.relPath === relPath) return
    cancelExpand()
    if (relPath === null) return
    const id = window.setTimeout(() => {
      expandTimer.current = null
      onExpand(relPath)
    }, DRAG_EXPAND_DELAY_MS)
    expandTimer.current = { relPath, id }
  }

  const end = (): void => {
    cancelExpand()
    cancelShow()
    sourceRef.current = null
    setSource(null)
    setOverFolder(null)
  }

  /** dragover on a place that lands in `folder`; `closedFolder` opens after a while. */
  const over = (
    event: DragEvent<HTMLElement>,
    folder: string,
    closedFolder: string | null
  ): void => {
    const source = sourceRef.current
    if (!source) return // Not a drag from the tree (files from the OS, text…).
    event.stopPropagation()
    scheduleExpand(closedFolder)
    const mode = modeOf(event)
    if (transferProblem(source, folder, mode)) {
      setOverFolder(null)
      return // Not calling preventDefault() refuses the drop.
    }
    event.preventDefault()
    event.dataTransfer.dropEffect = mode
    setOverFolder(folder)
  }

  const drop = (event: DragEvent<HTMLElement>, folder: string): void => {
    const dragged = sourceRef.current
    if (!dragged) return
    event.preventDefault()
    event.stopPropagation()
    const mode = modeOf(event)
    end()
    if (!transferProblem(dragged, folder, mode)) onTransfer(dragged, folder, mode)
  }

  /** Leaving for a place outside the zone: nothing is highlighted any more. */
  const leave = (event: DragEvent<HTMLElement>): void => {
    if (!sourceRef.current) return
    const next = event.relatedTarget
    if (next instanceof Node && event.currentTarget.contains(next)) return
    setOverFolder(null)
    cancelExpand()
  }

  const rowProps = (row: TreeRow): RowDragProps => {
    const folder = folderOf(row)
    const closedFolder = row.type === 'folder' && !row.expanded ? row.entry.relPath : null
    return {
      draggable: true,
      onDragStart: (event) => {
        event.stopPropagation()
        event.dataTransfer.effectAllowed = 'copyMove'
        event.dataTransfer.setData(TREE_DRAG_TYPE, row.entry.relPath)
        sourceRef.current = { relPath: row.entry.relPath, isFolder: row.type === 'folder' }
        // Changing the page during dragstart can make Chromium cancel the drag, and
        // the drag image would be the faded row: the page follows a tick later.
        cancelShow()
        showTimer.current = window.setTimeout(() => {
          showTimer.current = null
          setSource(sourceRef.current)
        }, 0)
      },
      onDragEnd: end,
      onDragOver: (event) => over(event, folder, closedFolder),
      onDragLeave: leave,
      onDrop: (event) => drop(event, folder)
    }
  }

  const rootProps: DropZoneProps = {
    onDragOver: (event) => over(event, '', null),
    onDragLeave: leave,
    onDrop: (event) => drop(event, '')
  }

  return { source, overFolder, rowProps, rootProps }
}
