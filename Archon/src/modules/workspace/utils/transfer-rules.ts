import { isSameOrInside, parentPath } from '@/core/utils/rel-path'
import type { TreeRow } from './flatten-tree'

/** An entry being moved or copied: dragged, cut or copied. */
export interface TransferSource {
  relPath: string
  isFolder: boolean
}

export type TransferMode = 'move' | 'copy'

export type TransferProblem = 'already-there' | 'into-itself'

/** The folder a drop or a paste on `row` lands in: the folder itself, or the file's folder. */
export function folderOf(row: TreeRow): string {
  return row.type === 'folder' ? row.entry.relPath : parentPath(row.entry.relPath)
}

/**
 * Why `source` cannot be moved or copied into `folder` (`''` is the root), or
 * `null`. Copying into its own folder is allowed: that is a duplicate.
 */
export function transferProblem(
  source: TransferSource,
  folder: string,
  mode: TransferMode
): TransferProblem | null {
  if (source.isFolder && isSameOrInside(folder, source.relPath)) return 'into-itself'
  if (mode === 'move' && parentPath(source.relPath) === folder) return 'already-there'
  return null
}

export const TRANSFER_PROBLEM_MESSAGE: Record<TransferProblem, string> = {
  'already-there': 'It is already in that folder',
  'into-itself': 'A folder cannot go inside itself'
}
