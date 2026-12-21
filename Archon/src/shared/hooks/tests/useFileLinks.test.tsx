import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { IndexedFile } from '@/core/types'
import { useWorkspaceStore } from '@/store'
import { createArchonApiMock, type ArchonApiMock } from '@/test/archon-api-mock'
import { createTestQueryClient, queryWrapper } from '@/test/render-with-query'
import { ok, SAMPLE_WORKSPACE } from '@/test/workspace-api-mock'
import { useIndexedFiles, useIndexUpdates } from '../useFileLinks'

const FILE: IndexedFile = {
  fileId: 'a',
  relPath: 'a.ardiag',
  kind: 'ardiag',
  title: 'A',
  diagramType: 'flowchart'
}

describe('useIndexedFiles', () => {
  let mock: ArchonApiMock

  beforeEach(() => {
    mock = createArchonApiMock()
    window.archon = mock.api
    useWorkspaceStore.getState().setCurrent(SAMPLE_WORKSPACE)
  })

  afterEach(() => {
    delete window.archon
    useWorkspaceStore.getState().setCurrent(null)
  })

  it('resolves ids once each, and reads them again when the index changes', async () => {
    mock.api.index.resolveFiles.mockResolvedValue(ok([]))
    const wrapper = queryWrapper(createTestQueryClient())
    const ids = ['b', 'a', 'b']
    const { result } = renderHook(
      () => {
        useIndexUpdates()
        return useIndexedFiles(ids)
      },
      { wrapper }
    )
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.files.size).toBe(0)
    expect(mock.api.index.resolveFiles).toHaveBeenCalledWith(['a', 'b'])

    mock.api.index.resolveFiles.mockResolvedValue(ok([FILE]))
    mock.emit('index:updated', null)
    await waitFor(() => expect(result.current.files.get('a')).toEqual(FILE))
  })

  it('is ready at once without ids, and asks nothing', () => {
    const { result } = renderHook(() => useIndexedFiles([]), { wrapper: queryWrapper() })
    expect(result.current.ready).toBe(true)
    expect(mock.api.index.resolveFiles).not.toHaveBeenCalled()
  })
})
