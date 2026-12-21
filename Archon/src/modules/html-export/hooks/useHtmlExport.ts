import { useRef, useState } from 'react'
import type { HtmlExportRenderers } from '@/core/types'
import { ipcClient } from '@/core/ipc/ipc-client'
import { useUiStore, useWorkspaceStore } from '@/store'
import { buildHtml } from '../build/build-html'
import { FONTS_CSS } from '../build/fonts'
import { activeTheme, themeCss } from '../build/theme-css'
import { collectSite } from '../collect/collect-site'

export interface HtmlExport {
  /** Exports the folder at `folderRel` (`''`: the whole workspace) as one HTML page. */
  run: (folderRel: string) => Promise<void>
  busy: boolean
}

const skipped = (count: number): string =>
  count === 0 ? '' : ` (${count} ${count === 1 ? 'file' : 'files'} skipped)`

/**
 * The workspace viewer export (plan 24): reads and draws every file in the
 * folder, builds the page, then main asks where to save it. Toasts follow the
 * progress; tabs, selection and viewports are left alone.
 */
export function useHtmlExport(renderers: HtmlExportRenderers): HtmlExport {
  const [busy, setBusy] = useState(false)
  const running = useRef(false)

  const run = async (folderRel: string): Promise<void> => {
    const workspace = useWorkspaceStore.getState().current
    if (!workspace || running.current) return
    const { notify, dismissToast } = useUiStore.getState()
    running.current = true
    setBusy(true)
    notify('Preparing the HTML export…')
    try {
      const { model, failed } = await collectSite(folderRel, workspace.name, {
        readTree: ipcClient.workspace.readTree,
        readDiagram: ipcClient.fs.readDiagram,
        readDocument: ipcClient.fs.readDocument,
        resolveFiles: ipcClient.index.resolveFiles,
        renderers,
        onProgress: (done, total) => {
          if (total > 0 && done < total) notify(`Exporting ${done + 1} / ${total}…`)
        }
      })
      const html = buildHtml(model, {
        theme: activeTheme(),
        tokensCss: themeCss(),
        fontsCss: FONTS_CSS,
        documentCss: renderers.documentCss
      })
      const result = await ipcClient.export.save({
        defaultName: folderRel ? model.tree.name : workspace.name,
        extension: 'html',
        data: html
      })
      if ('canceled' in result) dismissToast()
      else notify(`Exported to ${result.path}${skipped(failed)}`, failed > 0 ? 'error' : 'info')
    } catch (error) {
      notify(`Export failed: ${(error as Error).message}`, 'error')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return { run, busy }
}
