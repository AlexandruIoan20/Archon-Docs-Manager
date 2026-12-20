import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { HtmlExportRenderers } from '@/core/types'
import { useUiStore, useWorkspaceStore } from '@/store'
import { createArchonApiMock, type ArchonApiMock } from '@/test/archon-api-mock'
import { fail, ok, SAMPLE_WORKSPACE } from '@/test/workspace-api-mock'
import { useHtmlExport } from '../hooks/useHtmlExport'
import { RUNBOOK, TREE, TRIAGE } from './site-fixture'

// Empty drawings: the page is still built, without compressing anything.
const renderers: HtmlExportRenderers = {
  diagram: () => Promise.resolve({ svg: null, width: 0, height: 0, hotspots: [] }),
  document: () => '<p>Body</p>',
  documentCss: ''
}

describe('useHtmlExport', () => {
  let mock: ArchonApiMock

  beforeEach(() => {
    mock = createArchonApiMock({ tree: TREE })
    mock.api.fs.readDiagram.mockImplementation((path: string) =>
      Promise.resolve(path.endsWith('Broken.ardiag') ? fail('INVALID_FILE', 'bad') : ok(TRIAGE))
    )
    mock.api.fs.readDocument.mockResolvedValue(ok(RUNBOOK))
    window.archon = mock.api
    useWorkspaceStore.getState().setCurrent(SAMPLE_WORKSPACE)
    useUiStore.setState({ toast: null })
  })

  afterEach(() => {
    delete window.archon
    useWorkspaceStore.getState().setCurrent(null)
  })

  it('saves one HTML page named after the folder, and says what was skipped', async () => {
    mock.api.export.save.mockResolvedValue(ok({ path: '/tmp/Playbooks.html' }))
    const { result } = renderHook(() => useHtmlExport(renderers))
    await act(() => result.current.run('Playbooks'))

    const request = mock.api.export.save.mock.calls[0][0]
    expect(request).toMatchObject({ defaultName: 'Playbooks', extension: 'html' })
    expect(String(request.data)).toMatch(/^<!DOCTYPE html>/)
    expect(useUiStore.getState().toast).toMatchObject({
      message: 'Exported to /tmp/Playbooks.html (1 file skipped)',
      tone: 'error'
    })
    expect(result.current.busy).toBe(false)
  })

  it('uses the workspace name for the whole workspace, and closes the toast on cancel', async () => {
    const { result } = renderHook(() => useHtmlExport(renderers))
    await act(() => result.current.run(''))
    expect(mock.api.export.save.mock.calls[0][0].defaultName).toBe('SecOps Core')
    expect(useUiStore.getState().toast).toBeNull()
  })

  it('reports a folder that is gone', async () => {
    const { result } = renderHook(() => useHtmlExport(renderers))
    await act(() => result.current.run('Gone'))
    expect(mock.api.export.save).not.toHaveBeenCalled()
    expect(useUiStore.getState().toast).toMatchObject({
      message: 'Export failed: The folder no longer exists',
      tone: 'error'
    })
  })
})
