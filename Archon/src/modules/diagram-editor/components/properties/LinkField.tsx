import { useUiStore } from '@/store'
import { FileLinkRow } from '@/shared/components/links'
import { Button, IconButton, SectionLabel } from '@/shared/components/ui'
import { useIndexedFiles } from '@/shared/hooks/useFileLinks'
import { openFileAt } from '@/shared/utils/open-file'
import { useZoomIn } from '../../hooks/useZoomIn'
import { linkTarget, pickLinkTarget } from '../../links/node-links'
import { zoomInPlan } from '../../links/zoom-in'
import { useDiagramStoreApi } from '../../store/DiagramStoreProvider'
import type { FlowNode } from '../../utils/graph-mapping'

const NO_IDS: readonly string[] = []

export interface LinkFieldProps {
  node: FlowNode
  tabId: string
  /** The diagram's own path: it cannot be its own link. */
  relPath: string
}

/**
 * The file a node opens (plan 25): pick one, open it, change or remove it.
 * A C4 system or container without one can create its next level instead.
 */
export function LinkField({ node, tabId, relPath }: LinkFieldProps): React.JSX.Element {
  const store = useDiagramStoreApi()
  const zoomIn = useZoomIn(store, tabId)
  const { link } = node.data
  const links = useIndexedFiles(link ? [link] : NO_IDS)
  const { target, broken } = linkTarget(links, link)
  const plan = zoomInPlan(node)

  const setLink = (fileId: string | null): void =>
    store.getState().updateNodeData(node.id, { link: fileId }, { commit: true })
  const pick = (): void =>
    pickLinkTarget(relPath, (fileId, title) => {
      setLink(fileId)
      useUiStore.getState().notify(`Linked to ${title}`)
    })

  return (
    <section aria-label="Link" className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <SectionLabel className="mb-0">Link</SectionLabel>
        {link && (
          <div className="flex items-center gap-1">
            <Button size="sm" className="h-6 px-2" onClick={pick}>
              Change
            </Button>
            <IconButton icon="close" size="sm" label="Remove link" onClick={() => setLink(null)} />
          </div>
        )}
      </div>
      {!link && (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" icon="link" className="px-2.5" onClick={pick}>
            Link to a file…
          </Button>
          {plan && (
            <Button
              size="sm"
              icon="zoomLevels"
              className="px-2.5"
              onClick={() => void zoomIn(node.id)}
            >
              {plan.action}
            </Button>
          )}
        </div>
      )}
      {target && (
        <FileLinkRow
          className="-mx-1.5"
          kind={target.kind}
          title={target.title || target.relPath}
          detail={target.relPath}
          onOpen={() => openFileAt(target)}
        />
      )}
      {broken && (
        <p role="alert" className="text-[12px] leading-[1.5] text-danger">
          The linked file was not found. It may have been deleted.
        </p>
      )}
      {link && !target && !broken && <p className="text-[12px] text-fg-subtle">Looking it up…</p>}
      <p className="text-[11.5px] leading-[1.5] text-fg-subtle">
        {link
          ? 'Double-click the node, or its badge, to open it.'
          : 'Opens a diagram or document from this node: a sub-playbook, a runbook, the next C4 level.'}
      </p>
    </section>
  )
}
