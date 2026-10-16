import { Icon } from '@/shared/components/icons'
import { useDiagramStoreApi } from '../../store/DiagramStoreProvider'

/**
 * Ring, id badge and delete button around a selected node. The resize
 * handles (`NodeResizeChrome`) stand where the corner grips used to be.
 */
export function NodeSelectionChrome({ id }: { id: string }): React.JSX.Element {
  const store = useDiagramStoreApi()
  return (
    <>
      <div aria-hidden className="ar-node-ring" />
      <div className="ar-node-toolbar nodrag nopan">
        <span className="ar-node-badge">{id}</span>
        <button
          type="button"
          aria-label={`Delete ${id}`}
          className="ar-node-delete"
          onClick={(event) => {
            event.stopPropagation()
            store.getState().removeNodes([id])
          }}
        >
          <Icon name="trash" size={11} />
        </button>
      </div>
    </>
  )
}
