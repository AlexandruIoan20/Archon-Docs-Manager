import type { SearchResult } from '@/core/types'
import { openFileAt } from '@/shared/utils/open-file'

/**
 * Opens a result: its file, and for a diagram node the node selected and
 * centred (the diagram editor takes both over from `editor.store`).
 */
export function openSearchResult(result: SearchResult): void {
  openFileAt(result, result.nodeId)
}
