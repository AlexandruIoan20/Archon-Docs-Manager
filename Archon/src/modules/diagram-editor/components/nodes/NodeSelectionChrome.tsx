import { Icon } from '@/shared/components/icons'
import { useDiagramStoreApi } from '../../store/DiagramStoreProvider'

const GRIPS = ['tl', 'tc', 'tr', 'bl', 'bc', 'br'] as const

/**
 * Ring, six grips, the id badge and the delete button around a selected node.
 * `grips: false` for nodes whose resize controls stand in their place.
 */
export function NodeSelectionChrome({
  id,
  grips = true
}: {
  id: string
  grips?: boolean
}): React.JSX.Element {
  const store = useDiagramStoreApi()
  return (
    <>
      <div aria-hidden className="ar-node-ring" />
      {grips &&
        GRIPS.map((grip) => (
          <span key={grip} aria-hidden className={`ar-node-grip ar-node-grip--${grip}`} />
        ))}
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
