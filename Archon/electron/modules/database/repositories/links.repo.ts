import type { Backlink, IndexedFile } from '@/core/types'
import type { SqliteDatabase } from '../db'

/** More ids than any diagram has links; a longer list is cut, not refused. */
export const RESOLVE_MAX_IDS = 500

export interface LinksRepo {
  /** The indexed files among `fileIds`, in no particular order; unknown ids are skipped. */
  resolve: (fileIds: readonly string[]) => IndexedFile[]
  /** Nodes linking to the file at `relPath`, then documents listing it; none for an unknown path. */
  backlinks: (relPath: string) => Backlink[]
}

/** Reads node → file and document → diagram links (plan 25). */
export function createLinksRepo(db: SqliteDatabase): LinksRepo {
  const resolve = db.prepare<[string], IndexedFile>(`
    SELECT id AS fileId, rel_path AS relPath, kind, title, diagram_type AS diagramType
    FROM files WHERE id IN (SELECT value FROM json_each(?))`)
  // A node linking to its own diagram is not a way in: it is left out.
  const backlinks = db.prepare<{ path: string }, Backlink>(`
    WITH target AS (SELECT id FROM files WHERE rel_path = @path)
    SELECT f.id AS fileId, f.rel_path AS relPath, f.kind, f.title AS fileTitle,
           l.node_id AS nodeId, n.label AS nodeLabel, 0 AS rank, n.rowid AS position
    FROM node_links l
    JOIN target t ON l.target_id = t.id
    JOIN files f ON f.id = l.file_id
    JOIN diagram_nodes n ON n.file_id = l.file_id AND n.node_id = l.node_id
    WHERE l.file_id <> t.id
    UNION ALL
    SELECT f.id, f.rel_path, f.kind, f.title, NULL, NULL, 1, 0
    FROM doc_links d
    JOIN target t ON d.diagram_id = t.id
    JOIN files f ON f.id = d.doc_id
    ORDER BY rank, relPath COLLATE NOCASE, position`)

  return {
    resolve: (fileIds) => {
      const ids = [...new Set(fileIds.filter((id) => typeof id === 'string' && id !== ''))]
      if (ids.length === 0) return []
      return resolve.all(JSON.stringify(ids.slice(0, RESOLVE_MAX_IDS)))
    },
    backlinks: (relPath) =>
      backlinks
        .all({ path: relPath })
        .map(({ fileId, relPath: path, kind, fileTitle, nodeId, nodeLabel }) => ({
          fileId,
          relPath: path,
          kind,
          fileTitle,
          nodeId,
          nodeLabel
        }))
  }
}
