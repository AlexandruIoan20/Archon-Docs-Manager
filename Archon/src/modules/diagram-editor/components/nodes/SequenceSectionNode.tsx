import { memo } from 'react'
import { NodeResizeControl, type NodeProps } from '@xyflow/react'
import { cn } from '@/shared/utils/cn'
import { NODE_KINDS, nodeColor } from '../../constants/node-kinds'
import type { FlowNode } from '../../utils/graph-mapping'
import { NodeSelectionChrome } from './NodeSelectionChrome'

const ENDS = ['top', 'bottom'] as const

/**
 * A dashed vertical line splitting a sequence diagram into sections. Its title
 * names the section to its right. It lies under the lifelines, lengthens along
 * them only and is never connected.
 */
function SequenceSectionNodeComponent({
  id,
  type,
  data,
  selected
}: NodeProps<FlowNode>): React.JSX.Element {
  return (
    <>
      {selected &&
        ENDS.map((end) => (
          <NodeResizeControl
            key={end}
            position={end}
            resizeDirection="vertical"
            minHeight={NODE_KINDS[type].minSize.height}
            className="ar-resize-handle"
          />
        ))}
      <div
        role="group"
        aria-label={`${NODE_KINDS[type].label} ${data.label}`.trim()}
        className="ar-seq-section"
        style={{ '--node-color': nodeColor(type, data.color) } as React.CSSProperties}
      >
        <span aria-hidden className="ar-seq-section-line" />
        <span className={cn('ar-seq-section-title', !data.label && 'ar-seq-section-title--empty')}>
          {data.label || 'Untitled section'}
        </span>
      </div>
      {selected && <NodeSelectionChrome id={id} />}
    </>
  )
}

export const SequenceSectionNode = memo(SequenceSectionNodeComponent)
