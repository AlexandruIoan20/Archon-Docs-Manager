import type { EditorSlotProps, EditorTabRef } from '@/core/types'
import { UsedInSection } from '@/shared/components/links'
import { EmptyState } from '@/shared/components/ui'
import { useSelectedElements } from '../hooks/useSelectedElements'
import { selectIsMermaid } from '../store/diagram.store'
import { DiagramStoreProvider } from '../store/DiagramStoreProvider'
import { useDiagramStoreFor, useRegisteredStore } from '../store/store-registry'
import { EdgeProperties } from './properties/EdgeProperties'
import { EmptySelection } from './properties/EmptySelection'
import { MultiSelectionProperties } from './properties/MultiSelectionProperties'
import { NodeProperties } from './properties/NodeProperties'

function Content({ tab }: { tab: EditorTabRef }): React.JSX.Element {
  const selected = useSelectedElements()
  switch (selected.kind) {
    case 'none':
      return <EmptySelection relPath={tab.filePath} />
    case 'node':
      return <NodeProperties node={selected.node} tabId={tab.tabId} relPath={tab.filePath} />
    case 'edge':
      return <EdgeProperties edge={selected.edge} />
    case 'multiple':
      return <MultiSelectionProperties nodeIds={selected.nodeIds} edgeIds={selected.edgeIds} />
  }
}

/**
 * The diagram's inspector: edits what is selected on the canvas. The panel is
 * another slot of the shell, so the tab's store comes from the registry.
 */
export function PropertiesPanel({ tab }: EditorSlotProps): React.JSX.Element | null {
  const store = useRegisteredStore(tab.tabId)
  const mermaid = useDiagramStoreFor(tab.tabId, selectIsMermaid)
  if (!store) return null
  if (mermaid) {
    return (
      <div className="flex flex-col gap-5 p-3">
        <EmptyState className="px-1 py-3">
          This diagram is Mermaid text.
          <br />
          Edit it in the source pane; the preview follows.
        </EmptyState>
        <UsedInSection relPath={tab.filePath} />
      </div>
    )
  }
  return (
    <DiagramStoreProvider store={store}>
      {/* The container of the NAME | SUBTITLE columns above 320px. */}
      <div className="@container p-3">
        <Content tab={tab} />
      </div>
    </DiagramStoreProvider>
  )
}
