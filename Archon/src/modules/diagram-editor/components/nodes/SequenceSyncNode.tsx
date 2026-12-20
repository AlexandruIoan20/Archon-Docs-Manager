import { memo } from 'react'
import { NodeResizeControl, type NodeProps } from '@xyflow/react'
import { NODE_KINDS, nodeColor } from '../../constants/node-kinds'
import type { FlowNode } from '../../utils/graph-mapping'
import { NodeSelectionChrome } from './NodeSelectionChrome'

const SIDES = ['left', 'right'] as const

/**
 * A sync bar across lifelines: the flow waits here for the parallel actions
 * above it to finish. Widens along the lifelines only; never connected.
 */
function SequenceSyncNodeComponent({
  id,
  type,
  data,
  selected
}: NodeProps<FlowNode>): React.JSX.Element {
  return (
    <>
      {selected &&
        SIDES.map((side) => (
          <NodeResizeControl
            key={side}
            position={side}
            resizeDirection="horizontal"
            minWidth={NODE_KINDS[type].minSize.width}
            className="ar-resize-handle"
          />
        ))}
      <div
        role="group"
        aria-label={`${NODE_KINDS[type].label} ${data.label}`.trim()}
        className="ar-seq-sync"
        style={{ '--node-color': nodeColor(type, data.color) } as React.CSSProperties}
      >
        <span aria-hidden className="ar-seq-sync-bar" />
        {data.label && <span className="ar-seq-sync-label">{data.label}</span>}
      </div>
      {selected && <NodeSelectionChrome id={id} />}
    </>
  )
}

export const SequenceSyncNode = memo(SequenceSyncNodeComponent)
