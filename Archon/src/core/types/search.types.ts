import type { FileKind } from './editor.types'

export interface IndexStatus {
  indexing: boolean
  /** Files currently in the index. */
  files: number
  /** Files skipped at the last sync because they could not be read. */
  skipped: number
  /** ISO time of the last completed full sync, or `null`. */
  lastSync: string | null
}

export interface IndexProgress {
  state: 'indexing' | 'idle'
  done: number
  total: number
}

/**
 * One full-text match: a file (`nodeId` null) or a diagram node.
 * `snippet` marks matches with `SEARCH_MATCH_START` / `SEARCH_MATCH_END`.
 */
export interface SearchResult {
  fileId: string
  relPath: string
  kind: FileKind
  fileTitle: string
  nodeId: string | null
  nodeLabel: string | null
  snippet: string
  /** bm25 rank; lower is better. */
  score: number
}

/** A file of the index, found by its id (a node's link, a document's linked diagram). */
export interface IndexedFile {
  fileId: string
  relPath: string
  kind: FileKind
  title: string
  diagramType: string | null
}

/**
 * Something that points at a file: a diagram node linking to it (`nodeId` set)
 * or a document listing it among its linked diagrams (`nodeId` null).
 */
export interface Backlink {
  fileId: string
  relPath: string
  kind: FileKind
  fileTitle: string
  nodeId: string | null
  nodeLabel: string | null
}

export interface TagCount {
  tag: string
  count: number
}
