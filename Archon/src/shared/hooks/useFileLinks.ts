import { useEffect, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Backlink, IndexedFile } from '@/core/types'
import { ipcClient } from '@/core/ipc/ipc-client'
import { useWorkspaceStore } from '@/store'

/** Every query read from the index starts with this key; `index:updated` refreshes them all. */
export const INDEX_QUERY_ROOT = ['index'] as const

export interface IndexedFiles {
  /** By file id. */
  files: ReadonlyMap<string, IndexedFile>
  /** The index answered: an id missing from `files` is a broken link, not one still loading. */
  ready: boolean
}

const NO_BACKLINKS: readonly Backlink[] = []

/** The files behind `fileIds` (node links, linked diagrams), from the index (plan 25). */
export function useIndexedFiles(fileIds: readonly string[]): IndexedFiles {
  const workspaceId = useWorkspaceStore((s) => s.current?.id ?? null)
  const ids = useMemo(() => [...new Set(fileIds)].sort(), [fileIds])
  const { data, isSuccess } = useQuery({
    queryKey: [...INDEX_QUERY_ROOT, 'files', workspaceId, ...ids],
    queryFn: () => ipcClient.index.resolveFiles(ids),
    enabled: ids.length > 0 && workspaceId !== null,
    staleTime: Infinity,
    retry: false
  })
  const files = useMemo(() => new Map((data ?? []).map((file) => [file.fileId, file])), [data])
  return { files, ready: ids.length === 0 || isSuccess }
}

/** What links to the file at `relPath`: diagram nodes first, then documents. */
export function useBacklinks(relPath: string | null): readonly Backlink[] {
  const workspaceId = useWorkspaceStore((s) => s.current?.id ?? null)
  const { data } = useQuery({
    queryKey: [...INDEX_QUERY_ROOT, 'backlinks', workspaceId, relPath],
    queryFn: () => ipcClient.index.backlinks(relPath ?? ''),
    enabled: relPath !== null && workspaceId !== null,
    staleTime: Infinity,
    retry: false
  })
  return data ?? NO_BACKLINKS
}

/**
 * Reads index queries again whenever main says the index changed: a saved
 * link shows up in its target's „Used in” without reopening anything. Call once, in `App.tsx`.
 */
export function useIndexUpdates(): void {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!ipcClient.isAvailable()) return
    return ipcClient.on('index:updated', () => {
      void queryClient.invalidateQueries({ queryKey: INDEX_QUERY_ROOT })
    })
  }, [queryClient])
}
